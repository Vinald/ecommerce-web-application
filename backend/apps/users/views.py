from django.conf import settings
from django.db import transaction
from django.contrib.auth.tokens import default_token_generator
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from google.auth.transport import requests as google_requests
from google.oauth2 import id_token as google_id_token
from rest_framework import generics, permissions, status, viewsets
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import InvalidToken, TokenError
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from apps.core.throttling import AuthRateThrottle

from .models import Address, User
from .serializers import (
    AddressSerializer,
    ChangePasswordSerializer,
    DeleteAccountSerializer,
    GoogleAuthSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    RegisterSerializer,
    TwoFactorCodeSerializer,
    TwoFactorLoginSerializer,
    UserSerializer,
)
from . import two_factor
from .tasks import send_password_reset_email, send_verification_email
from .verification import read_token


def login_response(user):
    """Tokens for the user, or (with two-step login on) a challenge to trade for tokens plus a code."""
    if user.two_factor_enabled:
        return Response({"two_factor_required": True, "challenge": two_factor.make_challenge(user)})
    return Response({**two_factor.tokens_for(user), "user": UserSerializer(user, context={"two_factor_verified": False}).data})


class ThrottledTokenObtainPairView(TokenObtainPairView):
    """Email + password sign-in."""

    throttle_classes = [AuthRateThrottle]

    def post(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        try:
            serializer.is_valid(raise_exception=True)
        except TokenError as exc:
            raise InvalidToken(exc.args[0]) from exc
        return login_response(serializer.user)


class TwoFactorLoginView(APIView):
    """Second step of sign-in: the challenge from the first step plus an authenticator or recovery code."""

    permission_classes = [permissions.AllowAny]
    throttle_classes = [AuthRateThrottle]

    def post(self, request):
        serializer = TwoFactorLoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = two_factor.read_challenge(serializer.validated_data["challenge"])
        if user is None:
            return Response({"detail": "Your sign-in timed out. Please sign in again."}, status=status.HTTP_400_BAD_REQUEST)
        error = _check_code(user, serializer.validated_data["code"])
        if error:
            return error
        return Response({**two_factor.tokens_for(user, two_factor=True), "user": UserSerializer(user, context={"two_factor_verified": True}).data})


class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AuthRateThrottle]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        transaction.on_commit(lambda: send_verification_email.delay(str(user.pk)))
        refresh = RefreshToken.for_user(user)
        return Response(
            {
                "access": str(refresh.access_token),
                "refresh": str(refresh),
                "user": UserSerializer(user).data,
            },
            status=status.HTTP_201_CREATED,
        )


def verify_google_id_token(raw_token):
    """Verify a Google Identity Services ID token; returns its payload or raises ValueError."""
    payload = google_id_token.verify_oauth2_token(raw_token, google_requests.Request(), settings.GOOGLE_CLIENT_ID)
    if not payload.get("email_verified"):
        raise ValueError("Google account email is not verified.")
    return payload


class GoogleAuthView(APIView):
    """Sign in (or sign up) with a Google Identity Services ID token."""

    permission_classes = [permissions.AllowAny]
    throttle_classes = [AuthRateThrottle]

    def post(self, request):
        serializer = GoogleAuthSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        try:
            payload = verify_google_id_token(serializer.validated_data["id_token"])
        except ValueError as exc:
            message = str(exc) if "not verified" in str(exc) else "Invalid Google token."
            return Response({"detail": message}, status=status.HTTP_400_BAD_REQUEST)

        sub, email = payload["sub"], payload["email"]
        # Match the stable Google id first; fall back to the (Google-verified)
        # email to link an existing account, then remember the id.
        user = User.objects.filter(google_sub=sub).first() or User.objects.filter(email=email).first()
        if user is None:
            user = User.objects.create_user(
                username=email,
                email=email,
                password=None,
                first_name=payload.get("given_name", ""),
                last_name=payload.get("family_name", ""),
                google_sub=sub,
                email_verified=True,  # Google has verified it
            )
        elif not user.is_active:
            return Response({"detail": "This account has been closed."}, status=status.HTTP_403_FORBIDDEN)
        else:
            # Google vouches for this address, so it counts as verified.
            changed = {"google_sub"} if user.google_sub != sub else set()
            user.google_sub = sub
            if user.email == email and not user.email_verified:
                user.email_verified = True
                changed.add("email_verified")
            if changed:
                user.save(update_fields=sorted(changed))

        return login_response(user)


class MeView(generics.RetrieveUpdateAPIView):
    serializer_class = UserSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_object(self):
        return self.request.user


class AddressViewSet(viewsets.ModelViewSet):
    serializer_class = AddressSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        return Address.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)


class PasswordResetRequestView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AuthRateThrottle]

    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        user = User.objects.filter(email=serializer.validated_data["email"]).first()
        if user is not None:
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            send_password_reset_email.delay(str(user.pk), uid, token)

        # Same response whether or not the email matched, so we don't leak
        # which addresses have an account.
        return Response({"detail": "If an account exists for that email, a reset link has been sent."})


class PasswordResetConfirmView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [AuthRateThrottle]

    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        try:
            user = User.objects.get(pk=force_str(urlsafe_base64_decode(data["uid"])))
        except (User.DoesNotExist, ValueError, TypeError, OverflowError):
            user = None

        if user is None or not default_token_generator.check_token(user, data["token"]):
            return Response({"detail": "This reset link is invalid or has expired."}, status=status.HTTP_400_BAD_REQUEST)

        user.set_password(data["new_password"])
        user.save(update_fields=["password"])
        return Response({"detail": "Password has been reset."})


class ChangePasswordView(APIView):
    """Change (or, for Google-only accounts, set) the signed-in user's password."""

    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [AuthRateThrottle]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data["new_password"])
        request.user.save(update_fields=["password"])
        return Response(status=status.HTTP_204_NO_CONTENT)


class DeleteAccountView(APIView):
    """
    Close the signed-in user's account. Personal data is removed and the login
    disabled, but orders are kept (anonymised) for the store's records.
    """

    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [AuthRateThrottle]

    def post(self, request):
        serializer = DeleteAccountSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        user = request.user
        user.addresses.all().delete()
        placeholder = f"deleted-{user.pk}@deleted.invalid"
        user.email = user.username = placeholder
        user.first_name = user.last_name = user.phone_number = ""
        user.google_sub = None
        user.is_active = False
        user.set_unusable_password()
        user.save()
        return Response(status=status.HTTP_204_NO_CONTENT)


class GoogleConnectionView(APIView):
    """Link (POST an ID token) or unlink (DELETE) Google sign-in for the signed-in user."""

    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [AuthRateThrottle]

    def post(self, request):
        serializer = GoogleAuthSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            payload = verify_google_id_token(serializer.validated_data["id_token"])
        except ValueError:
            return Response({"detail": "Invalid Google token."}, status=status.HTTP_400_BAD_REQUEST)
        if User.objects.filter(google_sub=payload["sub"]).exclude(pk=request.user.pk).exists():
            return Response(
                {"detail": "That Google account is already linked to another account."}, status=status.HTTP_409_CONFLICT
            )
        request.user.google_sub = payload["sub"]
        if payload.get("email") == request.user.email:
            request.user.email_verified = True
        request.user.save(update_fields=["google_sub", "email_verified"])
        return Response(UserSerializer(request.user, context={"request": request}).data)

    def delete(self, request):
        if not request.user.has_usable_password():
            return Response(
                {"detail": "Set a password first, or you won't be able to sign in."}, status=status.HTTP_400_BAD_REQUEST
            )
        request.user.google_sub = None
        request.user.save(update_fields=["google_sub"])
        return Response(UserSerializer(request.user, context={"request": request}).data)


class VerifyEmailView(APIView):
    """Confirm an email address from the link we sent. Works signed out (the link may open on another device)."""

    permission_classes = [permissions.AllowAny]
    throttle_classes = [AuthRateThrottle]

    def post(self, request):
        user = read_token(str(request.data.get("token", "")))
        if user is None:
            return Response(
                {"detail": "This link is invalid or has expired. Sign in to get a new one."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not user.email_verified:
            user.email_verified = True
            user.save(update_fields=["email_verified"])
        return Response({"detail": "Email confirmed.", "email": user.email})


class ResendVerificationView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [AuthRateThrottle]

    def post(self, request):
        if request.user.email_verified:
            return Response({"detail": "Your email is already confirmed."})
        send_verification_email.delay(str(request.user.pk))
        return Response({"detail": f"We've sent a new link to {request.user.email}."})


def _check_code(user, code, allow_recovery=True):
    """None if the code is right, else the error Response to return."""
    try:
        if two_factor.check_code(user, code, allow_recovery=allow_recovery):
            return None
    except two_factor.TooManyAttempts:
        return Response(
            {"detail": "Too many wrong codes. Wait 15 minutes and try again."}, status=status.HTTP_429_TOO_MANY_REQUESTS
        )
    return Response({"code": ["That code isn't right. Check your authenticator app and try again."]}, status=status.HTTP_400_BAD_REQUEST)


class TwoFactorView(APIView):
    """Two-step login status for the signed-in user."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        user = request.user
        return Response({
            "enabled": user.two_factor_enabled,
            "recovery_codes_left": two_factor.recovery_codes_left(user) if user.two_factor_enabled else 0,
            "required": user.is_staff and settings.STAFF_REQUIRE_TWO_FACTOR,
        })


class TwoFactorSetupView(APIView):
    """Start setup: a new secret and QR code to scan. Nothing changes until a code is confirmed."""

    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [AuthRateThrottle]

    def post(self, request):
        if request.user.two_factor_enabled:
            return Response({"detail": "Two-step login is already on."}, status=status.HTTP_400_BAD_REQUEST)
        return Response(two_factor.start_setup(request.user))


class TwoFactorEnableView(APIView):
    """Finish setup with a code from the app. Returns recovery codes, and fresh tokens that count as a two-step sign-in."""

    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [AuthRateThrottle]

    def post(self, request):
        user = request.user
        if user.two_factor_enabled:
            return Response({"detail": "Two-step login is already on."}, status=status.HTTP_400_BAD_REQUEST)
        if not user.totp_secret:
            return Response({"detail": "Start the setup first."}, status=status.HTTP_400_BAD_REQUEST)
        serializer = TwoFactorCodeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        error = _check_code(user, serializer.validated_data["code"], allow_recovery=False)
        if error:
            return error
        codes = two_factor.enable(user)
        return Response({
            "recovery_codes": codes,
            **two_factor.tokens_for(user, two_factor=True),
            "user": UserSerializer(user, context={"two_factor_verified": True}).data,
        })


class TwoFactorDisableView(APIView):
    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [AuthRateThrottle]

    def post(self, request):
        user = request.user
        if not user.two_factor_enabled:
            return Response({"detail": "Two-step login is already off."}, status=status.HTTP_400_BAD_REQUEST)
        serializer = TwoFactorCodeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        error = _check_code(user, serializer.validated_data["code"])
        if error:
            return error
        two_factor.disable(user)
        return Response(UserSerializer(user, context={"request": request}).data)


class RecoveryCodesView(APIView):
    """Replace the recovery codes (the old ones stop working)."""

    permission_classes = [permissions.IsAuthenticated]
    throttle_classes = [AuthRateThrottle]

    def post(self, request):
        user = request.user
        if not user.two_factor_enabled:
            return Response({"detail": "Turn on two-step login first."}, status=status.HTTP_400_BAD_REQUEST)
        serializer = TwoFactorCodeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        error = _check_code(user, serializer.validated_data["code"], allow_recovery=False)
        if error:
            return error
        return Response({"recovery_codes": two_factor.new_recovery_codes(user)})
