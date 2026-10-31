"""Payment methods settled outside the site: staff mark the order paid when the money arrives."""

from django.conf import settings

from apps.orders.models import Order

from ..models import Payment
from .base import PaymentProvider


class CashOnDelivery(PaymentProvider):
    method = Payment.Method.CASH_ON_DELIVERY
    provider_name = "offline"
    label = "Cash on delivery"
    description = "Pay the rider in cash or mobile money when your order arrives."
    delivery_methods = (Order.DeliveryMethod.DELIVERY,)

    def is_configured(self):
        return settings.PAYMENT_CASH_ON_DELIVERY

    def start(self, order, payment, data):
        return {
            "status": "pending",
            "message": "Order received. We'll call you to confirm before we dispatch it. Pay when it arrives.",
        }


class PayAtPickup(PaymentProvider):
    method = Payment.Method.PAY_AT_PICKUP
    provider_name = "offline"
    label = "Pay at pickup"
    description = "Pay in cash or mobile money when you collect your order."
    delivery_methods = (Order.DeliveryMethod.PICKUP,)

    def is_configured(self):
        return settings.PAYMENT_PAY_AT_PICKUP

    def start(self, order, payment, data):
        return {
            "status": "pending",
            "message": "Order received. We'll let you know when it's ready to collect. Pay when you pick it up.",
        }


class BankTransfer(PaymentProvider):
    method = Payment.Method.BANK_TRANSFER
    provider_name = "offline"
    label = "Bank transfer"
    description = "Transfer the total to our bank account; we confirm once it arrives."

    def is_configured(self):
        details = settings.BANK_TRANSFER_DETAILS
        return bool(details["account_number"] and details["bank_name"])

    def instructions(self, order):
        """Account details plus a reference the customer quotes, so staff can match the transfer to the order."""
        reference = f"ORDER-{str(order.id)[:8].upper()}"
        return {**settings.BANK_TRANSFER_DETAILS, "reference": reference, "amount": order.total_cents}

    def start(self, order, payment, data):
        return {
            "status": "pending",
            "message": "Transfer the total using the reference below. We'll confirm your order once the money arrives.",
            "bank_details": self.instructions(order),
        }
