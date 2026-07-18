from celery import shared_task


@shared_task
def send_order_confirmation_email(order_id: str) -> None:
    """Fire-and-forget so checkout doesn't block on SMTP/SES latency."""
    from .models import Order

    order = Order.objects.select_related("user").get(id=order_id)
    # plug in your email backend / templated email here
    print(f"Sending confirmation for order {order.id} to {order.user.email}")


@shared_task
def sync_inventory_after_order(order_id: str) -> None:
    from apps.inventory.tasks import decrement_stock

    decrement_stock.delay(order_id)
