from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from .models import Address, User
from .two_factor import is_verified, staff_access


class UserSerializer(serializers.ModelSerializer):
    has_password = serializers.SerializerMethodField()
    google_connected = serializers.SerializerMethodField()
    staff_access = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id", "email", "email_verified", "first_name", "last_name", "phone_number", "is_staff", "has_password",
            "google_connected", "two_factor_enabled", "staff_access",
        ]
        # Email is the sign-in identity: changing it needs a verified flow, not a PATCH.
        read_only_fields = ["id", "email", "email_verified", "is_staff", "two_factor_enabled"]

    def get_has_password(self, user):
        return user.has_usable_password()

    def get_google_connected(self, user):
        return bool(user.google_sub)

    def get_staff_access(self, user):
        # Login views pass two_factor_verified; elsewhere it comes from the request's token.
        verified = self.context.get("two_factor_verified")
        if verified is None:
            request = self.context.get("request")
            verified = request is not None and is_verified(request)
        return staff_access(user, verified)


class TwoFactorCodeSerializer(serializers.Serializer):
    code = serializers.CharField(max_length=32, trim_whitespace=True)


class TwoFactorLoginSerializer(TwoFactorCodeSerializer):
    challenge = serializers.CharField(max_length=512)


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True, required=False, allow_blank=True)
    new_password = serializers.CharField(write_only=True, validators=[validate_password])
    new_password_confirm = serializers.CharField(write_only=True)

    def validate(self, attrs):
        user = self.context["request"].user
        # Google-only accounts have no password yet; they can set one without a current password.
        if user.has_usable_password() and not user.check_password(attrs.get("current_password", "")):
            raise serializers.ValidationError({"current_password": "Current password is incorrect."})
        if attrs["new_password"] != attrs["new_password_confirm"]:
            raise serializers.ValidationError({"new_password_confirm": "Passwords don't match."})
        return attrs


class DeleteAccountSerializer(serializers.Serializer):
    password = serializers.CharField(write_only=True, required=False, allow_blank=True)
    confirm = serializers.CharField(write_only=True, required=False, allow_blank=True)

    def validate(self, attrs):
        user = self.context["request"].user
        if user.has_usable_password():
            if not user.check_password(attrs.get("password", "")):
                raise serializers.ValidationError({"password": "Password is incorrect."})
        elif attrs.get("confirm") != "DELETE":
            raise serializers.ValidationError({"confirm": 'Type "DELETE" to confirm.'})
        return attrs


class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, validators=[validate_password])
    password_confirm = serializers.CharField(write_only=True)

    class Meta:
        model = User
        fields = ["email", "password", "password_confirm", "first_name", "last_name"]

    def validate(self, attrs):
        if attrs["password"] != attrs.pop("password_confirm"):
            raise serializers.ValidationError({"password_confirm": "Passwords don't match."})
        return attrs

    def create(self, validated_data):
        return User.objects.create_user(
            username=validated_data["email"],
            email=validated_data["email"],
            password=validated_data["password"],
            first_name=validated_data.get("first_name", ""),
            last_name=validated_data.get("last_name", ""),
        )


class AddressSerializer(serializers.ModelSerializer):
    class Meta:
        model = Address
        fields = ["id", "line1", "line2", "city", "region", "postal_code", "country", "is_default"]


class GoogleAuthSerializer(serializers.Serializer):
    id_token = serializers.CharField()


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PasswordResetConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    new_password = serializers.CharField(validators=[validate_password])
