from celery import shared_task
from django.db import transaction


@shared_task(bind=True, max_retries=3)
def decrement_stock(self, order_id: str) -> None:
    """
    Record the stock movements for an order (audit trail), off the request
    path. Stock itself is already deducted at checkout by
    apps.orders.services.price_and_reserve_items, so this must not change
    stock_quantity again.
    """
    from apps.orders.models import Order

    from .models import StockMovement, Warehouse

    try:
        order = Order.objects.prefetch_related("items").get(id=order_id)
    except Order.DoesNotExist:
        return  # deleted before the task ran (e.g. demo data cleared); nothing to record

    try:
        with transaction.atomic():
            warehouse, _ = Warehouse.objects.get_or_create(name="Main store", defaults={"region": "Kampala"})
            if StockMovement.objects.filter(reference=str(order.id), reason=StockMovement.Reason.ORDER).exists():
                return  # already recorded (task retried)
            StockMovement.objects.bulk_create(
                StockMovement(
                    variant_id=item.variant_id,
                    warehouse=warehouse,
                    quantity_delta=-item.quantity,
                    reason=StockMovement.Reason.ORDER,
                    reference=str(order.id),
                )
                for item in order.items.all()
            )
    except Exception as exc:
        raise self.retry(exc=exc, countdown=30)
