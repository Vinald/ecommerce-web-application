from django.conf import settings
from django.db import models

from apps.catalog.models import ProductVariant
from apps.core.models import TimeStampedModel


class Order(TimeStampedModel):
    class Status(models.TextChoices):
        """Where the order is in fulfilment. Payment is tracked separately (cash on delivery ships unpaid)."""

        PENDING = "pending", "Pending"
        CONFIRMED = "confirmed", "Confirmed"
        PACKED = "packed", "Packed"
        OUT_FOR_DELIVERY = "out_for_delivery", "Out for delivery"
        READY_FOR_PICKUP = "ready_for_pickup", "Ready for pickup"
        DELIVERED = "delivered", "Delivered"
        CANCELLED = "cancelled", "Cancelled"

    class PaymentStatus(models.TextChoices):
        UNPAID = "unpaid", "Unpaid"
        PAID = "paid", "Paid"
        REFUNDED = "refunded", "Refunded"

    class Channel(models.TextChoices):
        ONLINE = "online", "Online"
        POS = "pos", "In-store"

    class DeliveryMethod(models.TextChoices):
        DELIVERY = "delivery", "Home delivery"
        PICKUP = "pickup", "Pickup station"
        IN_STORE = "in_store", "In store"

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="orders")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    payment_status = models.CharField(max_length=10, choices=PaymentStatus.choices, default=PaymentStatus.UNPAID)
    channel = models.CharField(max_length=10, choices=Channel.choices, default=Channel.ONLINE)

    delivery_method = models.CharField(max_length=10, choices=DeliveryMethod.choices, default=DeliveryMethod.DELIVERY)
    delivery_zone = models.ForeignKey(
        "delivery.DeliveryZone", null=True, blank=True, on_delete=models.PROTECT, related_name="orders"
    )
    pickup_station = models.ForeignKey(
        "delivery.PickupStation", null=True, blank=True, on_delete=models.PROTECT, related_name="orders"
    )
    contact_phone = models.CharField(max_length=32, blank=True)
    shipping_address = models.JSONField()

    # All amounts in whole UGX. total = subtotal + delivery fee - discount, always computed server-side.
    subtotal_cents = models.PositiveIntegerField(default=0)
    delivery_fee_cents = models.PositiveIntegerField(default=0)
    discount_cents = models.PositiveIntegerField(default=0)  # voucher discount
    total_cents = models.PositiveIntegerField()
    currency = models.CharField(max_length=3, default="UGX")

    class Meta:
        indexes = [models.Index(fields=["user", "status"])]


class OrderItem(models.Model):
    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="items")
    variant = models.ForeignKey(ProductVariant, on_delete=models.PROTECT)
    quantity = models.PositiveIntegerField()
    unit_price = models.PositiveIntegerField()
    # Set when the line was priced by a flash sale, so cancelling can give the units back.
    flash_sale = models.ForeignKey(
        "promotions.FlashSale", null=True, blank=True, on_delete=models.SET_NULL, related_name="order_items"
    )


class OrderEvent(models.Model):
    """One step on the order's tracking timeline (placed, paid, confirmed, shipped...)."""

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="events")
    status = models.CharField(max_length=20)  # an Order.Status value, or "placed" / "paid"
    note = models.CharField(max_length=255, blank=True)
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, null=True, blank=True, on_delete=models.SET_NULL)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["created_at", "id"]


class SavedCart(models.Model):
    """A signed-in customer's cart, kept server-side so it follows them across
    devices and so we can send one reminder if they leave it (see tasks.py)."""

    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="saved_cart")
    items = models.JSONField(default=list)  # [{"variant": "<uuid>", "quantity": 2}, ...]
    updated_at = models.DateTimeField(auto_now=True)
    reminded_at = models.DateTimeField(null=True, blank=True)
