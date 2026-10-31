from celery import shared_task
from django.db import transaction


@shared_task(bind=True, max_retries=3)
def decrement_stock(self, order_id: str) -> None:
    """Runs off the request path, so checkout doesn't wait on inventory bookkeeping."""
    from apps.orders.models import Order

    from .models import StockMovement

    try:
        with transaction.atomic():
            order = Order.objects.prefetch_related("items__variant").select_for_update().get(id=order_id)
            for item in order.items.all():
                variant = item.variant
                variant.stock_quantity = variant.stock_quantity - item.quantity
                variant.save(update_fields=["stock_quantity"])
                StockMovement.objects.create(
                    variant=variant,
                    warehouse_id=1,
                    quantity_delta=-item.quantity,
                    reason=StockMovement.Reason.ORDER,
                    reference=str(order.id),
                )
    except Exception as exc:
        raise self.retry(exc=exc, countdown=30)
