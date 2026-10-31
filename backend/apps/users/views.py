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
    UserSerializer,
)
from .tasks import send_password_reset_email, send_verification_email
from .verification import read_token


class ThrottledTokenObtainPairView(TokenObtainPairView):
    throttle_classes = [AuthRateThrottle]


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

        refresh = RefreshToken.for_user(user)
        return Response(
            {
                "access": str(refresh.access_token),
                "refresh": str(refresh),
                "user": UserSerializer(user).data,
            }
        )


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
        return Response(UserSerializer(request.user).data)

    def delete(self, request):
        if not request.user.has_usable_password():
            return Response(
                {"detail": "Set a password first, or you won't be able to sign in."}, status=status.HTTP_400_BAD_REQUEST
            )
        request.user.google_sub = None
        request.user.save(update_fields=["google_sub"])
        return Response(UserSerializer(request.user).data)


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
