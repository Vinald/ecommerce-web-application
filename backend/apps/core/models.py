import uuid

from django.db import models


class TimeStampedModel(models.Model):
    """Abstract base: adds a UUID pk + created/updated timestamps to any model."""

    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True
