from django.db import models

from apps.core.models import TimeStampedModel
from apps.orders.models import Order


class Payment(TimeStampedModel):
    class Status(models.TextChoices):
        REQUIRES_ACTION = "requires_action", "Waiting for payment"
        SUCCEEDED = "succeeded", "Succeeded"
        FAILED = "failed", "Failed"

    class Method(models.TextChoices):
        CARD = "card", "Card"
        MOBILE_MONEY = "mobile_money", "Mobile money"
        CASH_ON_DELIVERY = "cash_on_delivery", "Cash on delivery"
        PAY_AT_PICKUP = "pay_at_pickup", "Pay at pickup"
        BANK_TRANSFER = "bank_transfer", "Bank transfer"
        CASH = "cash", "Cash (in store)"

    class Network(models.TextChoices):
        MTN = "MTN", "MTN Mobile Money"
        AIRTEL = "AIRTEL", "Airtel Money"

    order = models.OneToOneField(Order, on_delete=models.PROTECT, related_name="payment")
    method = models.CharField(max_length=20, choices=Method.choices, default=Method.CARD)
    provider = models.CharField(max_length=32, default="stripe")  # stripe, flutterwave, offline, pos
    # Our reference for this attempt (Stripe PaymentIntent id, Flutterwave tx_ref, ...).
    provider_reference = models.CharField(max_length=255, db_index=True)
    # The provider's own transaction id, once known (e.g. Flutterwave's numeric id).
    provider_transaction_id = models.CharField(max_length=64, blank=True)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.REQUIRES_ACTION)
    amount_cents = models.PositiveIntegerField()
    phone_number = models.CharField(max_length=20, blank=True)  # mobile money payer, e.g. 256772123456
    network = models.CharField(max_length=10, choices=Network.choices, blank=True)
    failure_reason = models.CharField(max_length=255, blank=True)
