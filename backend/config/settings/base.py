"""
Base settings shared by all environments.
Environment-specific values are pulled from env vars so the same image
runs unchanged in dev, staging, and prod (12-factor style).
"""
import os
from datetime import timedelta
from pathlib import Path

from celery.schedules import crontab

BASE_DIR = Path(__file__).resolve().parent.parent.parent

SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", "insecure-dev-key-change-me")
DEBUG = os.environ.get("DJANGO_DEBUG", "false").lower() == "true"
ALLOWED_HOSTS = [h for h in os.environ.get("DJANGO_ALLOWED_HOSTS", "").split(",") if h]
# Full origins (scheme + host) allowed to POST forms such as the admin login, e.g. https://yourdomain.com
CSRF_TRUSTED_ORIGINS = [o for o in os.environ.get("CSRF_TRUSTED_ORIGINS", "").split(",") if o]

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "django.contrib.postgres",  # trigram similarity for typo-tolerant search
    # third party
    "rest_framework",
    "rest_framework_simplejwt",
    "corsheaders",
    "django_filters",
    "drf_spectacular",
    # local apps
    "apps.core",
    "apps.users",
    "apps.catalog",
    "apps.orders",
    "apps.delivery",
    "apps.promotions",
    "apps.payments",
    "apps.inventory",
    "apps.marketing",
    "apps.dashboard",
    "apps.returns",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    # Serves collected static files (admin CSS/JS) from gunicorn in production.
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        # Project templates override app ones (the branded Django admin lives in templates/admin/).
        "DIRS": [BASE_DIR / "templates"],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

AUTH_USER_MODEL = "users.User"

# ---- Database ----
DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": os.environ.get("POSTGRES_DB", "ecommerce"),
        "USER": os.environ.get("POSTGRES_USER", "ecommerce"),
        "PASSWORD": os.environ.get("POSTGRES_PASSWORD", "ecommerce"),
        "HOST": os.environ.get("POSTGRES_HOST", "db"),
        "PORT": os.environ.get("POSTGRES_PORT", "5432"),
        "CONN_MAX_AGE": 60,
    }
}
# Optional read replica: point read-heavy queries here once traffic grows
if os.environ.get("POSTGRES_REPLICA_HOST"):
    DATABASES["replica"] = {
        **DATABASES["default"],
        "HOST": os.environ["POSTGRES_REPLICA_HOST"],
    }
    DATABASE_ROUTERS = ["config.db_routers.ReplicaRouter"]

# ---- Cache / Redis ----
REDIS_URL = os.environ.get("REDIS_URL", "redis://redis:6379/0")
CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.redis.RedisCache",
        "LOCATION": REDIS_URL,
    }
}
SESSION_ENGINE = "django.contrib.sessions.backends.cache"
SESSION_CACHE_ALIAS = "default"

# ---- Celery ----
CELERY_BROKER_URL = os.environ.get("CELERY_BROKER_URL", REDIS_URL)
CELERY_RESULT_BACKEND = os.environ.get("CELERY_RESULT_BACKEND", REDIS_URL)
CELERY_ACCEPT_CONTENT = ["json"]
CELERY_TASK_SERIALIZER = "json"
CELERY_RESULT_SERIALIZER = "json"
CELERY_TASK_TIME_LIMIT = 5 * 60
# Periodic jobs. Run by the worker's embedded beat (`celery worker -B`), fine
# for a single worker; move to a separate `celery beat` service if you scale out.
CELERY_BEAT_SCHEDULE = {
    "abandoned-cart-reminders": {"task": "apps.orders.tasks.send_abandoned_cart_reminders", "schedule": 60 * 60},
    "low-stock-alert": {"task": "apps.inventory.tasks.send_low_stock_alert", "schedule": crontab(hour=7, minute=0)},
}

# ---- DRF ----
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": (
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ),
    "DEFAULT_PERMISSION_CLASSES": ("rest_framework.permissions.IsAuthenticatedOrReadOnly",),
    "DEFAULT_FILTER_BACKENDS": ("django_filters.rest_framework.DjangoFilterBackend",),
    "DEFAULT_PAGINATION_CLASS": "rest_framework.pagination.PageNumberPagination",
    "PAGE_SIZE": 24,
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "DEFAULT_THROTTLE_RATES": {"auth": "20/min", "forms": "10/hour"},
    # How many reverse proxies sit in front of Django; throttles only trust that
    # many X-Forwarded-For hops, so clients can't fake their IP to dodge limits.
    # 0 = dev (direct), 1 = nginx (local-prod), 2 = Traefik + nginx (prod).
    "NUM_PROXIES": int(os.environ.get("DRF_NUM_PROXIES", "0")),
}
SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=30),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=7),
    "ROTATE_REFRESH_TOKENS": True,
}
SPECTACULAR_SETTINGS = {"TITLE": "Ecommerce API", "VERSION": "1.0.0"}

CORS_ALLOWED_ORIGINS = [o for o in os.environ.get("CORS_ALLOWED_ORIGINS", "").split(",") if o]

# Used to build links (e.g. password reset) that point back at the storefront.
FRONTEND_URL = os.environ.get("FRONTEND_URL", "http://localhost:3000")

# Shown on customer-facing emails (receipts, order confirmations) and the admin site.
BUSINESS_NAME = os.environ.get("BUSINESS_NAME", "Nald Store")
BUSINESS_SHORT_NAME = os.environ.get("BUSINESS_SHORT_NAME", "Nald Store")

# Orders whose subtotal reaches this (UGX) get free delivery; 0 turns the offer off.
FREE_DELIVERY_THRESHOLD = int(os.environ.get("FREE_DELIVERY_THRESHOLD", "0"))

# OAuth 2.0 client ID from Google Cloud Console, used to verify "Sign in with
# Google" ID tokens. Leave blank for local dev without Google sign-in.
GOOGLE_CLIENT_ID = os.environ.get("GOOGLE_CLIENT_ID", "")

# ---- Email ----
# Defaults to printing to the console (see apps/*/tasks.py) when unset, so
# local dev works without real SMTP credentials.
EMAIL_BACKEND = os.environ.get("EMAIL_BACKEND", "django.core.mail.backends.console.EmailBackend")
EMAIL_HOST = os.environ.get("EMAIL_HOST", "")
EMAIL_PORT = int(os.environ.get("EMAIL_PORT", "587"))
EMAIL_USE_TLS = os.environ.get("EMAIL_USE_TLS", "true").lower() == "true"
EMAIL_HOST_USER = os.environ.get("EMAIL_HOST_USER", "")
EMAIL_HOST_PASSWORD = os.environ.get("EMAIL_HOST_PASSWORD", "")
DEFAULT_FROM_EMAIL = os.environ.get("DEFAULT_FROM_EMAIL", "noreply@shop.example")

# Shop owner's inbox for new-order alerts; leave blank to skip that email.
ADMIN_EMAIL = os.environ.get("ADMIN_EMAIL", "")
# Variants at or below this many units show on the dashboard and in the daily low-stock email.
LOW_STOCK_THRESHOLD = int(os.environ.get("LOW_STOCK_THRESHOLD", "5"))
# Staff must sign in with two-step login (an authenticator-app code) to use the
# dashboard, point of sale, staff API and Django admin.
STAFF_REQUIRE_TWO_FACTOR = os.environ.get("STAFF_REQUIRE_TWO_FACTOR", "true").lower() == "true"

# ---- Static / media ----
STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

USE_S3 = os.environ.get("USE_S3", "false").lower() == "true"
# Django 5.1+ only reads STORAGES (the old DEFAULT_FILE_STORAGE setting is ignored).
STORAGES = {
    "default": {
        "BACKEND": "storages.backends.s3boto3.S3Boto3Storage" if USE_S3 else "django.core.files.storage.FileSystemStorage"
    },
    "staticfiles": {"BACKEND": "whitenoise.storage.CompressedManifestStaticFilesStorage"},
}
if USE_S3:
    # Credentials come from AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY (or an instance role).
    AWS_STORAGE_BUCKET_NAME = os.environ.get("AWS_STORAGE_BUCKET_NAME")
    AWS_S3_REGION_NAME = os.environ.get("AWS_S3_REGION_NAME", "us-east-1")
    AWS_DEFAULT_ACL = None  # access comes from the bucket policy (see docs/configuration.md), not per-file ACLs
    STORAGES["default"] = {
        "BACKEND": "storages.backends.s3.S3Storage",
        "OPTIONS": {
            # Product and category photos: public, plain URLs, through the CDN domain if set.
            "custom_domain": os.environ.get("AWS_S3_CUSTOM_DOMAIN") or None,  # e.g. media.yourdomain.com (CloudFront)
            "querystring_auth": False,
            # Never replace a file: a new upload gets a new name, so browsers and the CDN can cache forever.
            "file_overwrite": False,
            "object_parameters": {"CacheControl": "public, max-age=31536000, immutable"},
        },
    }
    STORAGES["private"] = {
        "BACKEND": "storages.backends.s3.S3Storage",
        "OPTIONS": {
            # Customers' return photos: under private/, which the bucket policy keeps closed.
            # Links are signed and expire, and never go through the public CDN domain.
            "location": "private",
            "custom_domain": None,
            "querystring_auth": True,
            "querystring_expire": 3600,
            "file_overwrite": False,
        },
    }
else:
    # Can be absolute (e.g. https://yourdomain.com/media/) so API image URLs
    # point at the public web server rather than whichever host made the request.
    MEDIA_URL = os.environ.get("MEDIA_URL", "media/")
    MEDIA_ROOT = BASE_DIR / "mediastorage"


# ---- Payments ----
STRIPE_SECRET_KEY = os.environ.get("STRIPE_SECRET_KEY", "")
STRIPE_WEBHOOK_SECRET = os.environ.get("STRIPE_WEBHOOK_SECRET", "")

# Flutterwave: MTN MoMo and Airtel Money (Uganda). Blank secret key = mobile money off.
FLUTTERWAVE_SECRET_KEY = os.environ.get("FLUTTERWAVE_SECRET_KEY", "")
# The "Secret hash" you set in the Flutterwave dashboard's webhook settings; sent back in the verif-hash header.
FLUTTERWAVE_WEBHOOK_HASH = os.environ.get("FLUTTERWAVE_WEBHOOK_HASH", "")
FLUTTERWAVE_BASE_URL = os.environ.get("FLUTTERWAVE_BASE_URL", "https://api.flutterwave.com/v3")

# SMS order updates via Africa's Talking. Blank = messages are only logged.
# Use username "sandbox" with a sandbox key to test in their simulator.
AFRICASTALKING_USERNAME = os.environ.get("AFRICASTALKING_USERNAME", "")
AFRICASTALKING_API_KEY = os.environ.get("AFRICASTALKING_API_KEY", "")
AFRICASTALKING_SENDER_ID = os.environ.get("AFRICASTALKING_SENDER_ID", "")  # approved alphanumeric sender name, optional

# Offline payment methods. Cash on delivery / pay at pickup are on by default;
# bank transfer appears once account details are set.
PAYMENT_CASH_ON_DELIVERY = os.environ.get("PAYMENT_CASH_ON_DELIVERY", "true").lower() == "true"
PAYMENT_PAY_AT_PICKUP = os.environ.get("PAYMENT_PAY_AT_PICKUP", "true").lower() == "true"
BANK_TRANSFER_DETAILS = {
    "bank_name": os.environ.get("BANK_TRANSFER_BANK_NAME", ""),
    "account_name": os.environ.get("BANK_TRANSFER_ACCOUNT_NAME", ""),
    "account_number": os.environ.get("BANK_TRANSFER_ACCOUNT_NUMBER", ""),
    "branch": os.environ.get("BANK_TRANSFER_BRANCH", ""),
    "swift_code": os.environ.get("BANK_TRANSFER_SWIFT_CODE", ""),
}

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
LANGUAGE_CODE = "en-us"
# The store's local time: "today" on the dashboard, daily reports, and when beat jobs run.
# Datetimes are still stored in UTC (USE_TZ).
TIME_ZONE = os.environ.get("TIME_ZONE", "Africa/Kampala")
CELERY_TIMEZONE = TIME_ZONE
USE_I18N = True
USE_TZ = True
