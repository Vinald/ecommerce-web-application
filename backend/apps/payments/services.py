"""
Thin wrapper around the Stripe SDK so views/tests don't talk to Stripe directly.
Swap this module out if you add a second provider (PayPal, Adyen, etc.).
"""
from django.conf import settings


def create_payment_intent(amount_cents: int, currency: str, order_id: str) -> dict:
    import stripe

    stripe.api_key = settings.STRIPE_SECRET_KEY
    intent = stripe.PaymentIntent.create(
        amount=amount_cents,
        currency=currency,
        metadata={"order_id": order_id},
    )
    return {"client_secret": intent.client_secret, "id": intent.id}


def verify_webhook(payload: bytes, sig_header: str):
    import stripe

    return stripe.Webhook.construct_event(payload, sig_header, settings.STRIPE_WEBHOOK_SECRET)
