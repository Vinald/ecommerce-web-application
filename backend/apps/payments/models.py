from django.db import models

from apps.core.models import TimeStampedModel
from apps.orders.models import Order


class Payment(TimeStampedModel):
    class Status(models.TextChoices):
        REQUIRES_ACTION = "requires_action", "Requires action"
        SUCCEEDED = "succeeded", "Succeeded"
        FAILED = "failed", "Failed"

    order = models.OneToOneField(Order, on_delete=models.PROTECT, related_name="payment")
    provider = models.CharField(max_length=32, default="stripe")
    provider_reference = models.CharField(max_length=255)  # e.g. Stripe PaymentIntent id
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.REQUIRES_ACTION)
    amount_cents = models.PositiveIntegerField()
