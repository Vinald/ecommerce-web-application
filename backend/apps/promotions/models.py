from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone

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


class FlashSaleQuerySet(models.QuerySet):
    def live(self):
        """On now and not sold out."""
        now = timezone.now()
        return self.filter(is_active=True, starts_at__lte=now, ends_at__gt=now, sold__lt=models.F("quantity"))


class FlashSale(TimeStampedModel):
    """A time-boxed price for a product, limited to `quantity` units. Normal price returns when it ends or sells out."""

    product = models.ForeignKey("catalog.Product", on_delete=models.CASCADE, related_name="flash_sales")
    sale_price = models.PositiveIntegerField(help_text="UGX, applies to every variant of the product.")
    starts_at = models.DateTimeField()
    ends_at = models.DateTimeField()
    quantity = models.PositiveIntegerField(help_text="Units available at the sale price.")
    sold = models.PositiveIntegerField(default=0, editable=False)
    is_active = models.BooleanField(default=True)

    objects = FlashSaleQuerySet.as_manager()

    class Meta:
        ordering = ["ends_at"]
        indexes = [models.Index(fields=["is_active", "starts_at", "ends_at"])]

    def clean(self):
        if self.ends_at and self.starts_at and self.ends_at <= self.starts_at:
            raise ValidationError({"ends_at": "The sale must end after it starts."})
        if self.product_id and self.sale_price >= self.product.price:
            raise ValidationError({"sale_price": "The sale price must be below the product's normal price."})

    @property
    def remaining(self):
        return max(0, self.quantity - self.sold)

    def __str__(self):
        return f"{self.product} at {self.sale_price}"
