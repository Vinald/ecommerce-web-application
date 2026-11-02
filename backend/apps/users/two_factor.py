"""
Two-step login: a 6-digit code from an authenticator app (TOTP), or a one-time
recovery code if the phone is lost.

Sign-in with a password or Google first returns a short-lived signed
"challenge" instead of tokens; trading it plus a code for tokens marks them
with the TWO_FACTOR_CLAIM. Staff tools require that claim (or, in the Django
admin, the session flag) when STAFF_REQUIRE_TWO_FACTOR is on.
"""

import hashlib
import hmac
import secrets

import pyotp
import segno
from django.conf import settings
from django.core import signing
from django.core.cache import cache
from django.db import transaction
from django.utils import timezone
from rest_framework_simplejwt.tokens import RefreshToken

TWO_FACTOR_CLAIM = "2fa"
SESSION_KEY = "two_factor_verified"  # Django admin (session) sign-ins

CHALLENGE_SALT = "users.two-factor-challenge"
CHALLENGE_MAX_AGE = 5 * 60
RECOVERY_CODE_COUNT = 10
# Wrong codes allowed per account before a cool-down, on top of the per-IP auth throttle.
MAX_FAILURES = 5
FAILURE_WINDOW = 15 * 60


class TooManyAttempts(Exception):
    pass


# ---- Staff access ----

def staff_access(user, verified):
    """
    What a staff member may do with this sign-in: "granted", "setup_two_factor"
    (not set up yet) or "sign_in_again" (set up, but this sign-in skipped the code).
    None for customers.
    """
    if not (user.is_authenticated and user.is_staff):
        return None
    if not settings.STAFF_REQUIRE_TWO_FACTOR:
        return "granted"
    if not user.two_factor_enabled:
        return "setup_two_factor"
    return "granted" if verified else "sign_in_again"


def is_verified(request):
    """Did this request's sign-in include a code? JWT claim for the API, session flag for the admin."""
    token = getattr(request, "auth", None)
    if token is not None and hasattr(token, "get"):
        return bool(token.get(TWO_FACTOR_CLAIM))
    session = getattr(request, "session", None)
    return bool(session and session.get(SESSION_KEY))


# ---- Sign-in ----

def tokens_for(user, two_factor=False):
    refresh = RefreshToken.for_user(user)
    if two_factor:
        # Copied into every access token minted from this refresh token.
        refresh[TWO_FACTOR_CLAIM] = True
    return {"access": str(refresh.access_token), "refresh": str(refresh)}


def make_challenge(user):
    return signing.dumps({"u": str(user.pk)}, salt=CHALLENGE_SALT)


def read_challenge(challenge):
    from .models import User

    try:
        data = signing.loads(challenge, salt=CHALLENGE_SALT, max_age=CHALLENGE_MAX_AGE)
    except signing.BadSignature:  # includes SignatureExpired
        return None
    return User.objects.filter(pk=data.get("u"), is_active=True, two_factor_enabled=True).first()


# ---- Setup ----

def start_setup(user):
    """Give the user a new secret to scan. Two-step login stays off until a code from it checks out."""
    secret = pyotp.random_base32()
    user.totp_secret = secret
    user.totp_last_counter = None
    user.save(update_fields=["totp_secret", "totp_last_counter"])
    uri = pyotp.TOTP(secret).provisioning_uri(name=user.email, issuer_name=settings.BUSINESS_SHORT_NAME)
    return {"secret": secret, "otpauth_url": uri, "qr_code": segno.make(uri, error="m").svg_data_uri(scale=5)}


@transaction.atomic
def enable(user):
    user.two_factor_enabled = True
    user.save(update_fields=["two_factor_enabled"])
    return new_recovery_codes(user)


@transaction.atomic
def disable(user):
    user.two_factor_enabled = False
    user.totp_secret = ""
    user.totp_last_counter = None
    user.save(update_fields=["two_factor_enabled", "totp_secret", "totp_last_counter"])
    user.recovery_codes.all().delete()


def _hash(code):
    return hashlib.sha256(code.encode()).hexdigest()


def _normalise(code):
    return "".join(ch for ch in str(code).lower() if ch.isalnum())


def new_recovery_codes(user):
    """Replace the user's recovery codes; returns the new ones (shown once, never stored in clear)."""
    from .models import RecoveryCode

    alphabet = "abcdefghjkmnpqrstuvwxyz23456789"  # no 0/o, 1/l/i
    codes = ["".join(secrets.choice(alphabet) for _ in range(10)) for _ in range(RECOVERY_CODE_COUNT)]
    user.recovery_codes.all().delete()
    RecoveryCode.objects.bulk_create(RecoveryCode(user=user, code_hash=_hash(c)) for c in codes)
    return [f"{c[:5]}-{c[5:]}" for c in codes]


# ---- Checking a code ----

def _check_totp(user, code):
    if not user.totp_secret:
        return False
    totp = pyotp.TOTP(user.totp_secret)
    current = totp.timecode(timezone.now())
    # Accept the previous and next 30-second step too, for phone clock drift.
    for counter in (current - 1, current, current + 1):
        if user.totp_last_counter is not None and counter <= user.totp_last_counter:
            continue  # already used: a code works once
        if hmac.compare_digest(totp.generate_otp(counter), code):
            user.totp_last_counter = counter
            user.save(update_fields=["totp_last_counter"])
            return True
    return False


def _use_recovery_code(user, code):
    match = user.recovery_codes.filter(code_hash=_hash(code), used_at__isnull=True).first()
    if match is None:
        return False
    match.used_at = timezone.now()
    match.save(update_fields=["used_at"])
    return True


def check_code(user, code, allow_recovery=True):
    """
    True if `code` is a valid authenticator code (or unused recovery code).
    Raises TooManyAttempts after MAX_FAILURES wrong codes in FAILURE_WINDOW.
    """
    key = f"two-factor-failures:{user.pk}"
    if cache.get(key, 0) >= MAX_FAILURES:
        raise TooManyAttempts
    code = _normalise(code)
    ok = (len(code) == 6 and code.isdigit() and _check_totp(user, code)) or (
        allow_recovery and len(code) == 10 and _use_recovery_code(user, code)
    )
    if ok:
        cache.delete(key)
    else:
        cache.add(key, 0, FAILURE_WINDOW)
        cache.incr(key)
    return ok


def recovery_codes_left(user):
    return user.recovery_codes.filter(used_at__isnull=True).count()
