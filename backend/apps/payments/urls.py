from django.urls import path

from .views import (
    create_intent,
    flutterwave_webhook,
    payment_methods,
    payment_options,
    payment_status,
    start_payment,
    stripe_webhook,
)

urlpatterns = [
    path("create-intent/", create_intent, name="create-intent"),
    path("webhook/", stripe_webhook, name="stripe-webhook"),
    path("start/", start_payment, name="payment-start"),
    path("options/", payment_options, name="payment-options"),
    path("orders/<uuid:order_id>/methods/", payment_methods, name="payment-methods"),
    path("orders/<uuid:order_id>/status/", payment_status, name="payment-status"),
    path("flutterwave/webhook/", flutterwave_webhook, name="flutterwave-webhook"),
]
