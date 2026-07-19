from rest_framework.throttling import ScopedRateThrottle


class AuthRateThrottle(ScopedRateThrottle):
    """Rate-limits credential-guessing/enumeration endpoints (login, register,
    password reset, Google auth) by IP. Rate is set via DEFAULT_THROTTLE_RATES["auth"]."""

    scope = "auth"
