from celery import shared_task
from django.conf import settings
from django.core.mail import send_mail


@shared_task
def send_order_confirmation_email(order_id: str) -> None:
    """Fire-and-forget so checkout doesn't block on SMTP/SES latency."""
    from .models import Order

    order = Order.objects.select_related("user").prefetch_related("items").get(id=order_id)
    # Prices are stored as whole units — UGX is a zero-decimal currency
    # (matches frontend/src/lib/format.ts), so no /100 division here.
    item_lines = "\n".join(
        f"  - Qty {item.quantity} x {item.unit_price_cents:,} {order.currency}"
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
    """Emails a receipt to an address given at the till — not necessarily
    order.user's email, since POS walk-in sales are billed to a placeholder
    account with no real inbox."""
    from .models import Order

    order = Order.objects.prefetch_related("items").get(id=order_id)
    item_lines = "\n".join(
        f"  - Qty {item.quantity} x {item.unit_price_cents:,} {order.currency}"
        for item in order.items.all()
    )
    send_mail(
        subject=f"{settings.BUSINESS_NAME} — Receipt #{str(order.id)[:8]}",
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
