from django.conf import settings
from django.db import models

from apps.core.models import TimeStampedModel


class Voucher(TimeStampedModel):
    class Kind(models.TextChoices):
        PERCENT = "percent", "Percent off"
        FIXED = "fixed", "Fixed amount off (UGX)"

    code = models.CharField(max_length=32, unique=True, help_text="Customers type this at checkout (not case sensitive).")
    description = models.CharField(max_length=200, blank=True, help_text='Shown to the customer, e.g. "10% off your first order".')
    kind = models.CharField(max_length=10, choices=Kind.choices, default=Kind.PERCENT)
    value = models.PositiveIntegerField(help_text="Percent (1-100) or UGX amount.")
    max_discount = models.PositiveIntegerField(null=True, blank=True, help_text="Cap for percent vouchers, in UGX.")
    min_subtotal = models.PositiveIntegerField(default=0, help_text="Minimum order subtotal in UGX.")
    starts_at = models.DateTimeField(null=True, blank=True)
    ends_at = models.DateTimeField(null=True, blank=True)
    usage_limit = models.PositiveIntegerField(null=True, blank=True, help_text="Total uses allowed (blank = unlimited).")
    per_customer_limit = models.PositiveIntegerField(default=1)
    times_used = models.PositiveIntegerField(default=0, editable=False)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["-created_at"]

    def save(self, *args, **kwargs):
        self.code = self.code.strip().upper()
        super().save(*args, **kwargs)

    def __str__(self):
        return self.code


class VoucherRedemption(TimeStampedModel):
    """A voucher used on an order. Deleted (and the use given back) if the order is cancelled."""

    voucher = models.ForeignKey(Voucher, on_delete=models.PROTECT, related_name="redemptions")
    order = models.OneToOneField("orders.Order", on_delete=models.CASCADE, related_name="voucher_redemption")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="voucher_redemptions")
    amount = models.PositiveIntegerField()
