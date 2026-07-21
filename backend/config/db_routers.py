from django.conf import settings


class ReplicaRouter:
    """Sends reads to the read replica when one is configured (see
    POSTGRES_REPLICA_HOST in settings/base.py), writes always go to the
    primary. No-op — everything falls back to "default" — if no replica
    is configured."""

    def db_for_read(self, model, **hints):
        if "replica" in settings.DATABASES:
            return "replica"
        return None

    def db_for_write(self, model, **hints):
        return "default"

    def allow_relation(self, obj1, obj2, **hints):
        return True

    def allow_migrate(self, db, app_label, model_name=None, **hints):
        return db == "default"
