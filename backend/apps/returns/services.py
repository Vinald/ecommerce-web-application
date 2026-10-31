from datetime import timedelta

from django.db import transaction
from django.db.models import F, Sum
from rest_framework import serializers

from apps.catalog.models import ProductVariant
from apps.orders.models import Order
from apps.orders.services import record_event

from .models import ReturnItem, ReturnRequest

RETURN_WINDOW = timedelta(days=7)

TRANSITIONS = {
    ReturnRequest.Status.REQUESTED: {ReturnRequest.Status.APPROVED, ReturnRequest.Status.REJECTED},
    ReturnRequest.Status.APPROVED: {ReturnRequest.Status.RECEIVED, ReturnRequest.Status.REJECTED},
    ReturnRequest.Status.RECEIVED: {ReturnRequest.Status.REFUNDED},
    ReturnRequest.Status.REJECTED: set(),
    ReturnRequest.Status.REFUNDED: set(),
}


def returnable_until(order):
    """End of the return window (7 days after delivery), or None if the order can't be returned."""
    if order.status != Order.Status.DELIVERED or order.channel == Order.Channel.POS:
        return None
    delivered = next((e for e in order.events.all() if e.status == Order.Status.DELIVERED), None)
    return (delivered.created_at if delivered else order.updated_at) + RETURN_WINDOW


def returnable_quantities(order) -> dict[int, int]:
    """order_item id -> units that can still be returned (bought minus already in open or finished returns)."""
    taken = dict(
        ReturnItem.objects.filter(order_item__order=order)
        .exclude(request__status=ReturnRequest.Status.REJECTED)
        .values_list("order_item")
        .annotate(n=Sum("quantity"))
    )
    return {item.id: item.quantity - taken.get(item.id, 0) for item in order.items.all()}


def transition_return(request: ReturnRequest, new_status: str, *, by, note: str = "", refund_amount=None):
    if new_status not in TRANSITIONS[request.status]:
        raise serializers.ValidationError(
            {"status": f"Can't move a return from {request.get_status_display()} to {new_status}."}
        )
    with transaction.atomic():
        if new_status == ReturnRequest.Status.RECEIVED:
            # The goods are back on the shelf.
            for item in request.items.select_related("order_item"):
                ProductVariant.objects.filter(pk=item.order_item.variant_id).update(
                    stock_quantity=F("stock_quantity") + item.quantity
                )
        if new_status == ReturnRequest.Status.REFUNDED:
            amount = request.items_value if refund_amount is None else refund_amount
            order = request.order
            if amount > order.total_cents:
                raise serializers.ValidationError({"refund_amount": "The refund can't be more than the order total."})
            request.refund_amount = amount
            record_event(order, "refunded", by=by, note=f"Refunded {order.currency} {amount:,} for a return")
            refunded = sum(r.refund_amount or 0 for r in order.returns.exclude(pk=request.pk)) + amount
            if refunded >= order.total_cents:
                order.payment_status = Order.PaymentStatus.REFUNDED
                order.save(update_fields=["payment_status", "updated_at"])
        request.status = new_status
        if note:
            request.staff_note = note[:255]
        request.save()
    from .tasks import send_return_update

    transaction.on_commit(lambda: send_return_update.delay(request.pk))
    return request
