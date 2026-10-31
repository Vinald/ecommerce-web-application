from rest_framework.throttling import SimpleRateThrottle


class _PerIPRateThrottle(SimpleRateThrottle):
    """
    Throttle every caller (signed in or not) by client IP under a fixed scope.

    Note: DRF's ScopedRateThrottle reads its scope from the *view's*
    `throttle_scope` attribute and silently allows everything when it's
    missing, which is why these used to be no-ops. The client IP comes from
    get_ident(), which only trusts X-Forwarded-For as far as NUM_PROXIES allows.
    """

    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


class AuthRateThrottle(_PerIPRateThrottle):
    """Credential-guessing/enumeration endpoints (login, register, password reset, Google auth). Rate: DEFAULT_THROTTLE_RATES["auth"]."""

    scope = "auth"


class FormRateThrottle(_PerIPRateThrottle):
    """Public forms (contact, newsletter), so bots can't flood the shop's inbox. Rate: DEFAULT_THROTTLE_RATES["forms"]."""

    scope = "forms"
