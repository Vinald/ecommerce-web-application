"""Email verification links: signed, tied to the address, valid for 3 days. No database table needed."""

from django.core import signing

SALT = "users.email-verification"
MAX_AGE = 3 * 24 * 60 * 60


def make_token(user) -> str:
    return signing.dumps({"u": str(user.pk), "e": user.email}, salt=SALT, compress=True)


def read_token(token: str):
    """Return the user the link was made for, or None if it's invalid, expired, or the email has changed since."""
    from .models import User

    try:
        data = signing.loads(token, salt=SALT, max_age=MAX_AGE)
    except signing.BadSignature:  # includes SignatureExpired
        return None
    user = User.objects.filter(pk=data.get("u"), is_active=True).first()
    return user if user and user.email == data.get("e") else None
