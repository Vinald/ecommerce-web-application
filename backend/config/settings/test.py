from .dev import *  # noqa

# Tests must not share cache state with the real dev-server Redis instance —
# cache_page-decorated views (see apps/catalog/views.py) would otherwise leak
# cached responses across test runs, since Django doesn't clear the cache
# between tests the way it rolls back DB transactions.
CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
    }
}
