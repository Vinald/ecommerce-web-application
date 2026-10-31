from .dev import *  # noqa

# Tests must not share cache state with the real dev-server Redis instance:
# cache_page-decorated views (see apps/catalog/views.py) would otherwise leak
# cached responses across test runs, since Django doesn't clear the cache
# between tests the way it rolls back DB transactions.
CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
    }
}

# No collectstatic in tests, so skip the hashed-manifest storage (it errors on missing entries when DEBUG is off).
STORAGES = {**STORAGES, "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"}}  # noqa: F405

# Run Celery tasks inline: never queue test work onto the dev Redis broker (a running worker would pick it up).
CELERY_TASK_ALWAYS_EAGER = True
CELERY_TASK_EAGER_PROPAGATES = True
