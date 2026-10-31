import os

from .base import *  # noqa

DEBUG = False

if SECRET_KEY in ("insecure-dev-key-change-me", "change-me", ""):  # noqa: F405
    from django.core.exceptions import ImproperlyConfigured

    raise ImproperlyConfigured("Set DJANGO_SECRET_KEY in .env.prod to a long random value (see .env.prod.example).")

# Behind Traefik/nginx, TLS ends at the proxy; trust its X-Forwarded-Proto so
# Django knows the original request was HTTPS (otherwise SSL redirect loops).
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

# DJANGO_HTTPS=false only for running the production build over plain HTTP
# locally (docker-compose.local-prod.yml). Never turn it off on a real server.
HTTPS = os.environ.get("DJANGO_HTTPS", "true").lower() == "true"
SECURE_SSL_REDIRECT = HTTPS
SESSION_COOKIE_SECURE = HTTPS
CSRF_COOKIE_SECURE = HTTPS
SECURE_HSTS_SECONDS = 60 * 60 * 24 * 30 if HTTPS else 0
SECURE_HSTS_INCLUDE_SUBDOMAINS = HTTPS
SECURE_HSTS_PRELOAD = HTTPS

# Enable read-replica routing automatically when POSTGRES_REPLICA_HOST is set (see base.py)

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "standard": {
            "format": "%(asctime)s %(levelname)s %(name)s: %(message)s",
        },
    },
    "handlers": {
        "console": {
            "class": "logging.StreamHandler",
            "formatter": "standard",
        },
    },
    "root": {
        "handlers": ["console"],
        "level": "INFO",
    },
    "loggers": {
        "django.request": {
            "handlers": ["console"],
            "level": "WARNING",
            "propagate": False,
        },
    },
}

# Error tracking: no-op unless SENTRY_DSN is set, matching the pattern used
# elsewhere in this codebase for optional integrations (Stripe, Google, WhatsApp).
SENTRY_DSN = os.environ.get("SENTRY_DSN", "")
if SENTRY_DSN:
    import sentry_sdk
    from sentry_sdk.integrations.django import DjangoIntegration

    sentry_sdk.init(dsn=SENTRY_DSN, integrations=[DjangoIntegration()], traces_sample_rate=0.1)
