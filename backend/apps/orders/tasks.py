from datetime import timedelta

from celery import shared_task
from django.conf import settings
from django.core.mail import send_mail


@shared_task
def send_order_confirmation_email(order_id: str) -> None:
    """Fire-and-forget so checkout doesn't block on SMTP/SES latency."""
    from .models import Order

    order = Order.objects.select_related("user").prefetch_related("items").get(id=order_id)
    # Prices are stored as whole units: UGX is a zero-decimal currency
    # (matches frontend/src/lib/format.ts), so no /100 division here.
    item_lines = "\n".join(
        f"  - Qty {item.quantity} x {item.unit_price:,} {order.currency}"
        for item in order.items.all()
    )
    send_mail(
        subject=f"Order confirmation #{str(order.id)[:8]}",
        message=(
            f"Thanks for your order!\n\n"
            f"Order #{str(order.id)[:8]}\n{item_lines}\n\n"
            f"Total: {order.total_cents:,} {order.currency}\n"
            f"Status: {order.get_status_display()}"
        ),
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[order.user.email],
    )


@shared_task
def send_receipt_email(order_id: str, email: str) -> None:
    """Emails a receipt to an address given at the till, not necessarily
    order.user's email, since POS walk-in sales are billed to a placeholder
    account with no real inbox."""
    from .models import Order

    order = Order.objects.prefetch_related("items").get(id=order_id)
    item_lines = "\n".join(
        f"  - Qty {item.quantity} x {item.unit_price:,} {order.currency}"
        for item in order.items.all()
    )
    send_mail(
        subject=f"{settings.BUSINESS_NAME} | Receipt #{str(order.id)[:8]}",
        message=(
            f"{settings.BUSINESS_NAME}\n\n"
            f"Here's your receipt.\n\n"
            f"Order #{str(order.id)[:8]}\n{item_lines}\n\n"
            f"Total: {order.total_cents:,} {order.currency}\n"
            f"Status: {order.get_status_display()}"
        ),
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[email],
    )


@shared_task
def sync_inventory_after_order(order_id: str) -> None:
    from apps.inventory.tasks import decrement_stock

    decrement_stock.delay(order_id)


@shared_task
def send_admin_new_order_notification(order_id: str) -> None:
    """Lets the shop owner know a new order needs fulfilling. No-op if ADMIN_EMAIL isn't set."""
    if not settings.ADMIN_EMAIL:
        return

    from .models import Order

    order = Order.objects.select_related("user").get(id=order_id)
    send_mail(
        subject=f"New order #{str(order.id)[:8]} from {order.user.email}",
        message=(
            f"Order #{str(order.id)[:8]}\n"
            f"Customer: {order.user.email}\n"
            f"Total: {order.total_cents:,} {order.currency}\n"
            f"Status: {order.get_status_display()}"
        ),
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[settings.ADMIN_EMAIL],
    )


def order_sms_text(order, event: str) -> str | None:
    """The SMS for an order event, or None if this event doesn't get one. Kept short (one or two SMS segments)."""
    from .models import Order

    ref = f"#{str(order.id)[:8]}"
    store = settings.BUSINESS_SHORT_NAME
    due = f"UGX {order.total_cents:,}"
    unpaid = order.payment_status != Order.PaymentStatus.PAID
    track = f"{settings.FRONTEND_URL}/orders/{order.id}"

    if event == "placed":
        return f"{store}: Thanks! Order {ref} ({due}) received. We'll confirm it shortly. Track: {track}"
    if event == Order.Status.CONFIRMED:
        return f"{store}: Order {ref} is confirmed and being prepared."
    if event == Order.Status.OUT_FOR_DELIVERY:
        pay = f" Please have {due} ready." if unpaid else ""
        return f"{store}: Order {ref} is out for delivery. Keep your phone on so the rider can reach you.{pay}"
    if event == Order.Status.READY_FOR_PICKUP:
        station = order.pickup_station
        where = f" at {station.name}" if station else ""
        hours = f" ({station.opening_hours})" if station and station.opening_hours else ""
        pay = f" Pay {due} when you collect." if unpaid else ""
        return f"{store}: Order {ref} is ready for pickup{where}{hours}.{pay}"
    if event == Order.Status.DELIVERED:
        return f"{store}: Order {ref} has been {'collected' if order.delivery_method == Order.DeliveryMethod.PICKUP else 'delivered'}. Thank you for shopping with us!"
    if event == Order.Status.CANCELLED:
        return f"{store}: Order {ref} has been cancelled. Questions? Reply or call us."
    return None


@shared_task
def send_order_sms(order_id: str, event: str) -> None:
    """Text the customer about an order event. No-op for in-store sales or orders without a usable phone number."""
    from apps.core.sms import send_sms

    from .models import Order

    order = Order.objects.select_related("user", "pickup_station").filter(id=order_id).first()
    if order is None or order.delivery_method == Order.DeliveryMethod.IN_STORE:
        return
    text = order_sms_text(order, event)
    phone = order.contact_phone or order.user.phone_number
    if text and phone:
        send_sms(phone, text)


ABANDONED_AFTER = timedelta(hours=24)
ABANDONED_UNTIL = timedelta(days=7)  # older carts are stale; don't email about them


@shared_task
def send_abandoned_cart_reminders() -> int:
    """Hourly (Celery beat): one email per cart left untouched for a day.

    A cart earns a new reminder only after it changes again, so nobody gets
    repeated emails about the same cart.
    """
    from django.db.models import F, Q
    from django.utils import timezone

    from .cart import _lines
    from .models import SavedCart

    now = timezone.now()
    carts = (
        SavedCart.objects.filter(
            updated_at__lte=now - ABANDONED_AFTER,
            updated_at__gte=now - ABANDONED_UNTIL,
            user__is_active=True,
        )
        .filter(Q(reminded_at__isnull=True) | Q(reminded_at__lt=F("updated_at")))
        .exclude(items=[])
        .exclude(user__email="")
        .select_related("user")
    )
    sent = 0
    for cart in carts:
        lines = _lines(cart.items)
        if lines:
            send_mail(**abandoned_cart_email(cart.user, lines), from_email=settings.DEFAULT_FROM_EMAIL,
                      recipient_list=[cart.user.email], fail_silently=True)
            sent += 1
        # update() so updated_at stays put and the cart isn't treated as changed.
        SavedCart.objects.filter(pk=cart.pk).update(reminded_at=now)
    return sent


def abandoned_cart_email(user, lines) -> dict:
    name = user.first_name or "there"
    rows = "\n".join(
        f"- {line['productName']} x{line['quantity']}: {line['currency']} {line['unitPriceCents'] * line['quantity']:,}"
        for line in lines[:10]
    )
    more = f"\n...and {len(lines) - 10} more" if len(lines) > 10 else ""
    return {
        "subject": f"You left something in your {settings.BUSINESS_NAME} cart",
        "message": (
            f"Hi {name},\n\n"
            f"You still have these in your cart:\n\n{rows}{more}\n\n"
            f"Pick up where you left off: {settings.FRONTEND_URL}/cart\n\n"
            "Prices and stock can change, so check out soon to get them.\n\n"
            f"{settings.BUSINESS_NAME}"
        ),
    }
