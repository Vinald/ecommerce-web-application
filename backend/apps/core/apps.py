from django.apps import AppConfig


class CoreConfig(AppConfig):
    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.core"


class TimeStampedModel:
    """Mixin fields reused across apps — import the real version from apps.core.models."""
