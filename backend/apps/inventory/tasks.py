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


@shared_task
def send_low_stock_alert() -> int:
    """Daily (Celery beat): email ADMIN_EMAIL the variants running low. No-op if none, or ADMIN_EMAIL is unset."""
    from django.conf import settings
    from django.core.mail import send_mail

    from apps.catalog.models import ProductVariant

    if not settings.ADMIN_EMAIL:
        return 0
    low = list(
        ProductVariant.objects.filter(product__is_active=True, stock_quantity__lte=settings.LOW_STOCK_THRESHOLD)
        .select_related("product")
        .order_by("stock_quantity", "product__name")
    )
    if not low:
        return 0
    rows = "\n".join(
        f"- {v.product.name} ({v.sku}): {'OUT OF STOCK' if v.stock_quantity == 0 else f'{v.stock_quantity} left'}"
        for v in low[:50]
    )
    more = f"\n...and {len(low) - 50} more" if len(low) > 50 else ""
    send_mail(
        subject=f"{settings.BUSINESS_NAME}: {len(low)} item(s) low on stock",
        message=f"These items are at or below {settings.LOW_STOCK_THRESHOLD} units:\n\n{rows}{more}\n\n"
        f"Dashboard: {settings.FRONTEND_URL}/dashboard",
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[settings.ADMIN_EMAIL],
        fail_silently=True,
    )
    return len(low)
