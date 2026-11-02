import os
import uuid

from django.conf import settings
from django.db import models

from apps.core.models import TimeStampedModel
from apps.core.storage import private_storage


class ReturnRequest(TimeStampedModel):
    """A customer asking to send items back (the 7-day returns promise).

    Flow: requested -> approved -> received (items restocked) -> refunded,
    or requested -> rejected. Money is refunded by hand (mobile money, cash,
    card dashboard); "refunded" records that it was done and how much.
    """

    class Status(models.TextChoices):
        REQUESTED = "requested", "Requested"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"
        RECEIVED = "received", "Received"
        REFUNDED = "refunded", "Refunded"

    class Reason(models.TextChoices):
        DAMAGED = "damaged", "Arrived damaged or faulty"
        WRONG_ITEM = "wrong_item", "Wrong item sent"
        NOT_AS_DESCRIBED = "not_as_described", "Not as described"
        CHANGED_MIND = "changed_mind", "Changed my mind"
        OTHER = "other", "Other"

    order = models.ForeignKey("orders.Order", on_delete=models.CASCADE, related_name="returns")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="return_requests")
    reason = models.CharField(max_length=20, choices=Reason.choices)
    details = models.TextField(blank=True, max_length=2000)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.REQUESTED)
    staff_note = models.CharField(max_length=255, blank=True, help_text="Shown to the customer.")
    refund_amount = models.PositiveIntegerField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Return for #{str(self.order_id)[:8]} ({self.get_status_display()})"

    @property
    def items_value(self):
        return sum(i.quantity * i.order_item.unit_price for i in self.items.all())


class ReturnItem(models.Model):
    request = models.ForeignKey(ReturnRequest, on_delete=models.CASCADE, related_name="items")
    order_item = models.ForeignKey("orders.OrderItem", on_delete=models.CASCADE, related_name="return_items")
    quantity = models.PositiveIntegerField()


def _photo_path(instance, filename):
    # Random names: on the server's disk media is served publicly, so don't use the customer's filename or anything guessable.
    return f"returns/{uuid.uuid4().hex}{os.path.splitext(filename)[1].lower()[:5]}"


class ReturnPhoto(models.Model):
    request = models.ForeignKey(ReturnRequest, on_delete=models.CASCADE, related_name="photos")
    image = models.ImageField(upload_to=_photo_path, storage=private_storage)
