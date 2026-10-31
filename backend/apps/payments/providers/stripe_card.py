from django.conf import settings

from ..models import Payment
from ..services import create_payment_intent
from .base import PaymentProvider


class StripeCard(PaymentProvider):
    method = Payment.Method.CARD
    provider_name = "stripe"
    label = "Card"
    description = "Visa or Mastercard, paid securely on this page."

    def is_configured(self):
        return bool(settings.STRIPE_SECRET_KEY)

    def start(self, order, payment, data):
        intent = create_payment_intent(order.total_cents, order.currency, str(order.id))
        payment.provider_reference = intent["id"]
        payment.save(update_fields=["provider_reference", "updated_at"])
        # The Stripe webhook (payments.views.stripe_webhook) completes the payment.
        return {"status": "requires_action", "client_secret": intent["client_secret"]}
