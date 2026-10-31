import hmac

from django.conf import settings
from django.db import transaction
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.response import Response

from apps.core.throttling import AuthRateThrottle

from apps.orders.models import Order

from apps.orders.services import mark_paid

from .models import Payment
from .providers import available_for, get_provider
from .providers.flutterwave import verify_and_complete
from .serializers import PaymentSummarySerializer, StartPaymentSerializer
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


@api_view(["GET"])
@permission_classes([permissions.IsAuthenticated])
def payment_methods(request, order_id):
    """Payment methods offered for this order (depends on configuration and delivery method)."""
    order = get_object_or_404(Order, id=order_id, user=request.user)
    return Response({"methods": [p.describe() for p in available_for(order)]})


@api_view(["GET"])
@permission_classes([permissions.AllowAny])
def payment_options(request):
    """Payment methods checkout can offer for a delivery method (?delivery_method=delivery|pickup), before the order exists."""
    method = request.query_params.get("delivery_method", Order.DeliveryMethod.DELIVERY)
    if method not in (Order.DeliveryMethod.DELIVERY, Order.DeliveryMethod.PICKUP):
        return Response({"detail": "delivery_method must be delivery or pickup."}, status=status.HTTP_400_BAD_REQUEST)
    draft = Order(delivery_method=method)  # unsaved: only used to ask each provider if it applies
    return Response({"methods": [p.describe() for p in available_for(draft)]})


@api_view(["POST"])
@permission_classes([permissions.IsAuthenticated])
@throttle_classes([AuthRateThrottle])
def start_payment(request):
    serializer = StartPaymentSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    data = serializer.validated_data
    order = get_object_or_404(Order, id=data["order_id"], user=request.user)

    if order.payment_status == Order.PaymentStatus.PAID:
        return Response({"detail": "This order is already paid."}, status=status.HTTP_400_BAD_REQUEST)
    if order.status == Order.Status.CANCELLED:
        return Response({"detail": "This order was cancelled."}, status=status.HTTP_400_BAD_REQUEST)
    provider = get_provider(data["method"])
    if provider is None or not provider.is_available_for(order):
        return Response({"detail": "That payment method isn't available for this order."}, status=status.HTTP_400_BAD_REQUEST)

    with transaction.atomic():
        payment, _ = Payment.objects.select_for_update().get_or_create(
            order=order, defaults={"amount_cents": order.total_cents, "provider_reference": f"order-{order.id}"}
        )
        # Switching method resets the attempt.
        payment.method, payment.provider = provider.method, provider.provider_name
        payment.amount_cents = order.total_cents
        payment.status, payment.failure_reason = Payment.Status.REQUIRES_ACTION, ""
        payment.provider_reference = payment.provider_reference or f"order-{order.id}"
        payment.save()
    result = provider.start(order, payment, data)
    return Response({**result, "method": provider.method, "order_id": str(order.id)})


@api_view(["GET"])
@permission_classes([permissions.IsAuthenticated])
def payment_status(request, order_id):
    """Current payment state; for mobile money this also re-checks with the provider."""
    order = get_object_or_404(Order, id=order_id, user=request.user)
    payment = Payment.objects.filter(order=order).first()
    if payment is not None:
        provider = get_provider(payment.method)
        if provider is not None:
            provider.refresh(payment)
        payment.refresh_from_db()
        order.refresh_from_db()
    return Response(
        {
            "order_status": order.status,
            "payment_status": order.payment_status,
            "payment": PaymentSummarySerializer(payment).data if payment else None,
        }
    )


@api_view(["POST"])
@permission_classes([permissions.AllowAny])
def flutterwave_webhook(request):
    """
    Flutterwave calls this after a charge. The verif-hash header must equal the
    secret hash set in the Flutterwave dashboard; even then the payment is
    re-verified with Flutterwave's API before anything is marked paid.
    """
    expected = settings.FLUTTERWAVE_WEBHOOK_HASH
    received = request.headers.get("verif-hash", "")
    if not expected or not hmac.compare_digest(received, expected):
        return HttpResponse(status=401)

    data = (request.data or {}).get("data") or {}
    payment = Payment.objects.filter(provider="flutterwave", provider_reference=data.get("tx_ref", "")).first()
    if payment is not None and payment.status != Payment.Status.SUCCEEDED:
        verify_and_complete(payment)
    # Always 200 for authentic calls, so Flutterwave doesn't retry unknown references forever.
    return HttpResponse(status=200)
