from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    """Custom user so we can extend it later without a painful migration."""

    email = models.EmailField(unique=True)
    phone_number = models.CharField(max_length=32, blank=True)
    # Google's stable account id ("sub" claim). Matched before email so a
    # changed Gmail address doesn't create a second account.
    google_sub = models.CharField(max_length=255, unique=True, null=True, blank=True)
    # Confirmed through the emailed link, or by Google for Google sign-ins.
    email_verified = models.BooleanField(default=False)
    # Two-step login (authenticator app). The secret is kept while setup is
    # pending; two_factor_enabled flips on once a first code checks out.
    totp_secret = models.CharField(max_length=64, blank=True)
    two_factor_enabled = models.BooleanField(default=False)
    # Time step of the last code accepted, so a code can't be used twice.
    totp_last_counter = models.BigIntegerField(null=True, blank=True)

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["username"]


class Address(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="addresses")
    line1 = models.CharField(max_length=255)
    line2 = models.CharField(max_length=255, blank=True)
    city = models.CharField(max_length=120)
    region = models.CharField(max_length=120, blank=True)
    postal_code = models.CharField(max_length=20, blank=True)  # many Ugandan addresses have none
    country = models.CharField(max_length=2)  # ISO 3166-1 alpha-2
    is_default = models.BooleanField(default=False)

    def save(self, *args, **kwargs):
        # A user has at most one default address: making this one the
        # default demotes the others.
        super().save(*args, **kwargs)
        if self.is_default:
            Address.objects.filter(user=self.user, is_default=True).exclude(pk=self.pk).update(is_default=False)


class RecoveryCode(models.Model):
    """One-time code for signing in without the authenticator app. Only a hash is stored."""

    user = models.ForeignKey(User, on_delete=models.CASCADE, related_name="recovery_codes")
    code_hash = models.CharField(max_length=64)
    used_at = models.DateTimeField(null=True, blank=True)
