from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from rest_framework import permissions
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from apps.orders.models import Order

from apps.orders.services import mark_paid

from .models import Payment
from .services import create_payment_intent, verify_webhook


@api_view(["POST"])
@permission_classes([permissions.IsAuthenticated])
def create_intent(request):
    order = get_object_or_404(Order, id=request.data.get("order_id"), user=request.user)
    intent = create_payment_intent(order.total_cents, order.currency, str(order.id))
    Payment.objects.update_or_create(
        order=order,
        defaults={"provider_reference": intent["id"], "amount_cents": order.total_cents},
    )
    return Response({"client_secret": intent["client_secret"]})


@api_view(["POST"])
@permission_classes([permissions.AllowAny])
def stripe_webhook(request):
    try:
        event = verify_webhook(request.body, request.headers.get("Stripe-Signature", ""))
    except Exception:
        return HttpResponse(status=400)

    if event["type"] == "payment_intent.succeeded":
        pi = event["data"]["object"]
        Payment.objects.filter(provider_reference=pi["id"]).update(status=Payment.Status.SUCCEEDED)
        # Stripe retries webhooks, so only act on the first delivery.
        for order in Order.objects.filter(payment__provider_reference=pi["id"]).exclude(
            payment_status=Order.PaymentStatus.PAID
        ):
            mark_paid(order, note="Card payment (Stripe)")

    return HttpResponse(status=200)
