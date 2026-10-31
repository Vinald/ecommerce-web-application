from django.conf import settings
from django.db import transaction
from django.db.models import F
from rest_framework import serializers

from apps.catalog.models import ProductVariant

from .models import Order, OrderEvent, OrderItem


def price_and_reserve_items(items_data):
    """Price each line item off the current variant/product data, and reserve
    stock for it. Shared by the online checkout and POS sale paths so both
    enforce the same stock/availability rules. Must be called inside an
    atomic transaction by the caller.

    Returns (total_cents, currency, priced_items) where priced_items are
    unsaved OrderItems; the caller sets `order` and saves them.
    """
    from apps.promotions.models import FlashSale

    total_cents = 0
    currency = "UGX"
    priced_items = []
    for item in items_data:
        # Lock the row so two concurrent orders can't both oversell the
        # last unit of stock. This is the one place stock is deducted;
        # apps.inventory.tasks.decrement_stock only records the audit trail.
        variant = ProductVariant.objects.select_for_update().get(pk=item["variant"].pk)
        quantity = item["quantity"]
        if not variant.product.is_active:
            raise serializers.ValidationError(f"{variant.product.name} is no longer available.")
        if variant.stock_quantity < quantity:
            raise serializers.ValidationError(
                f"Only {variant.stock_quantity} left in stock for {variant.product.name}."
            )
        variant.stock_quantity -= quantity
        variant.save(update_fields=["stock_quantity"])

        unit_price = variant.price_override_cents or variant.product.price
        # A live flash sale wins. Locked so the last sale units can't be sold twice.
        sale = FlashSale.objects.select_for_update().live().filter(product_id=variant.product_id).first()
        if sale:
            if sale.remaining < quantity:
                raise serializers.ValidationError(
                    f"Only {sale.remaining} left at the flash sale price for {variant.product.name}."
                )
            FlashSale.objects.filter(pk=sale.pk).update(sold=F("sold") + quantity)
            unit_price = min(unit_price, sale.sale_price)
        currency = variant.product.currency
        total_cents += unit_price * quantity
        priced_items.append(
            OrderItem(variant=variant, quantity=quantity, unit_price=unit_price, flash_sale=sale)
        )

    return total_cents, currency, priced_items


def release_flash_sale_units(order):
    """Cancelled order: put its flash sale units back on sale."""
    from apps.promotions.models import FlashSale

    for item in order.items.filter(flash_sale__isnull=False):
        FlashSale.objects.filter(pk=item.flash_sale_id, sold__gte=item.quantity).update(sold=F("sold") - item.quantity)


# Allowed fulfilment moves. Payment is separate (see mark_paid).
TRANSITIONS = {
    Order.Status.PENDING: {Order.Status.CONFIRMED, Order.Status.CANCELLED},
    Order.Status.CONFIRMED: {Order.Status.PACKED, Order.Status.CANCELLED},
    Order.Status.PACKED: {Order.Status.OUT_FOR_DELIVERY, Order.Status.READY_FOR_PICKUP, Order.Status.CANCELLED},
    Order.Status.OUT_FOR_DELIVERY: {Order.Status.DELIVERED},
    Order.Status.READY_FOR_PICKUP: {Order.Status.DELIVERED},
    Order.Status.DELIVERED: set(),
    Order.Status.CANCELLED: set(),
}

EVENT_PLACED = "placed"
EVENT_PAID = "paid"


def record_event(order, status, *, by=None, note=""):
    return OrderEvent.objects.create(order=order, status=status, note=note, created_by=by)


def delivery_fee_for(subtotal, method, zone=None, station=None):
    """Fee in UGX for the chosen delivery option; free over FREE_DELIVERY_THRESHOLD (if set)."""
    if method == Order.DeliveryMethod.IN_STORE:
        return 0
    threshold = settings.FREE_DELIVERY_THRESHOLD
    if threshold and subtotal >= threshold:
        return 0
    if method == Order.DeliveryMethod.PICKUP:
        return station.fee if station else 0
    return zone.fee if zone else 0


def transition_order(order, new_status, *, by=None, note=""):
    """
    Move an order along its fulfilment lifecycle, recording a timeline event.
    Cancelling puts the reserved stock back. Raises ValidationError for moves
    that aren't allowed (e.g. delivered -> packed, or out for delivery on a
    pickup order).
    """
    if new_status not in TRANSITIONS.get(order.status, set()):
        raise serializers.ValidationError(f"Can't move an order from {order.get_status_display()} to {new_status}.")
    if new_status == Order.Status.OUT_FOR_DELIVERY and order.delivery_method != Order.DeliveryMethod.DELIVERY:
        raise serializers.ValidationError("Only home-delivery orders can go out for delivery.")
    if new_status == Order.Status.READY_FOR_PICKUP and order.delivery_method != Order.DeliveryMethod.PICKUP:
        raise serializers.ValidationError("Only pickup orders can be ready for pickup.")

    with transaction.atomic():
        if new_status == Order.Status.CANCELLED:
            from apps.promotions.services import release

            release(order)  # give any voucher use back
            release_flash_sale_units(order)
            for item in order.items.select_related("variant"):
                variant = ProductVariant.objects.select_for_update().get(pk=item.variant_id)
                variant.stock_quantity += item.quantity
                variant.save(update_fields=["stock_quantity"])
        order.status = new_status
        order.save(update_fields=["status", "updated_at"])
        record_event(order, new_status, by=by, note=note)
        notify_customer(order, new_status)
    return order


def notify_customer(order, event):
    """Queue the customer's SMS for this event once the transaction commits (nothing is sent if it rolls back)."""
    from .tasks import send_order_sms

    order_id = str(order.id)
    transaction.on_commit(lambda: send_order_sms.delay(order_id, str(event)))


def mark_paid(order, *, by=None, note=""):
    """Record payment. A paid online order that was waiting on payment is confirmed automatically."""
    with transaction.atomic():
        order.payment_status = Order.PaymentStatus.PAID
        order.save(update_fields=["payment_status", "updated_at"])
        record_event(order, EVENT_PAID, by=by, note=note)
        if order.status == Order.Status.PENDING:
            transition_order(order, Order.Status.CONFIRMED, by=by, note="Payment received")
    return order
