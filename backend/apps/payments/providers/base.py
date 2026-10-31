"""
Payment provider interface. Each payment method (card, mobile money, cash
on delivery...) is a provider with the same small surface, so views and
checkout don't care which one is in use.
"""

import logging

from django.db import transaction

from apps.orders.models import Order
from apps.orders.services import mark_paid

from ..models import Payment

logger = logging.getLogger(__name__)


class PaymentProvider:
    method: str
    provider_name: str
    label: str
    description: str = ""
    # Delivery methods this payment method makes sense for (None = any).
    delivery_methods: tuple | None = None

    def is_configured(self) -> bool:
        return True

    def is_available_for(self, order: Order) -> bool:
        return self.is_configured() and (self.delivery_methods is None or order.delivery_method in self.delivery_methods)

    def start(self, order: Order, payment: Payment, data: dict) -> dict:
        """Begin paying for `order`; returns what the checkout needs next (a redirect, instructions...)."""
        raise NotImplementedError

    def refresh(self, payment: Payment) -> None:
        """Re-check a pending payment with the provider (fallback for a missed webhook). Default: nothing to check."""

    def describe(self) -> dict:
        return {"method": self.method, "label": self.label, "description": self.description}


def complete_payment(payment: Payment, *, transaction_id: str = "", note: str = "") -> bool:
    """
    Mark a payment succeeded and its order paid, exactly once, even if a
    webhook and a status poll arrive together. Returns True if this call did it.
    """
    with transaction.atomic():
        order = Order.objects.select_for_update().get(pk=payment.order_id)
        payment = Payment.objects.select_for_update().get(pk=payment.pk)
        if order.payment_status == Order.PaymentStatus.PAID:
            return False
        payment.status = Payment.Status.SUCCEEDED
        payment.failure_reason = ""
        if transaction_id:
            payment.provider_transaction_id = transaction_id
        payment.save(update_fields=["status", "failure_reason", "provider_transaction_id", "updated_at"])
        mark_paid(order, note=note or f"Paid by {payment.get_method_display().lower()}")
    return True


def fail_payment(payment: Payment, reason: str) -> None:
    logger.warning("Payment %s failed: %s", payment.provider_reference, reason)
    Payment.objects.filter(pk=payment.pk).exclude(status=Payment.Status.SUCCEEDED).update(
        status=Payment.Status.FAILED, failure_reason=reason[:255]
    )
