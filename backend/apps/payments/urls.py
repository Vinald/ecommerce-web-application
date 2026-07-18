from django.urls import path

from .views import create_intent, stripe_webhook

urlpatterns = [
    path("create-intent/", create_intent, name="create-intent"),
    path("webhook/", stripe_webhook, name="stripe-webhook"),
]
