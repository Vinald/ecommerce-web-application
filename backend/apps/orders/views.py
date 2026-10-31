from django.contrib.auth import get_user_model
from django.db import transaction
from django.shortcuts import get_object_or_404
from rest_framework import permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.payments.models import Payment

from .models import Order, OrderItem, SavedCart
from .serializers import OrderSerializer, OrderStatusUpdateSerializer, PosSaleSerializer, SendReceiptSerializer
from .services import EVENT_PAID, EVENT_PLACED, notify_customer, price_and_reserve_items, record_event, transition_order
from .tasks import (
    send_admin_new_order_notification,
    send_order_confirmation_email,
    send_receipt_email,
    sync_inventory_after_order,
)

User = get_user_model()

WALKIN_CUSTOMER_EMAIL = "walkin@pos.local"


class OrderViewSet(viewsets.ModelViewSet):
    serializer_class = OrderSerializer
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ["get", "post", "head"]

    def get_queryset(self):
        return (
            Order.objects.filter(user=self.request.user)
            .select_related("delivery_zone", "pickup_station")
            .prefetch_related("items__variant__product__images", "events")
        )

    def perform_create(self, serializer):
        order = serializer.save(user=self.request.user)
        SavedCart.objects.filter(user=self.request.user).update(items=[])  # bought; nothing to remind about
        send_order_confirmation_email.delay(str(order.id))
        send_admin_new_order_notification.delay(str(order.id))
        sync_inventory_after_order.delay(str(order.id))
        notify_customer(order, EVENT_PLACED)

    @action(detail=True, methods=["post"])
    def cancel(self, request, pk=None):
        order = self.get_object()
        # Customers can cancel until the order is packed. Paid orders need a
        # refund, so those go through the store instead.
        if order.status not in (Order.Status.PENDING, Order.Status.CONFIRMED) or (
            order.payment_status == Order.PaymentStatus.PAID
        ):
            return Response(
                {"detail": "This order can no longer be cancelled online. Please contact us."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        transition_order(order, Order.Status.CANCELLED, by=request.user, note="Cancelled by customer")
        return Response(self.get_serializer(order).data)

    @action(detail=True, methods=["post"], url_path="status", permission_classes=[permissions.IsAdminUser])
    def update_status(self, request, pk=None):
        """Staff: move any order along its lifecycle (confirm, pack, dispatch, deliver, cancel)."""
        order = get_object_or_404(Order, pk=pk)
        serializer = OrderStatusUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        transition_order(
            order, serializer.validated_data["status"], by=request.user, note=serializer.validated_data.get("note", "")
        )
        return Response(OrderSerializer(order).data)

    @action(detail=False, methods=["post"], permission_classes=[permissions.IsAdminUser])
    def pos(self, request):
        serializer = PosSaleSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        customer_email = data.get("customer_email") or WALKIN_CUSTOMER_EMAIL
        with transaction.atomic():
            customer, created = User.objects.get_or_create(
                email=customer_email, defaults={"username": customer_email}
            )
            if created:
                customer.set_unusable_password()
                customer.save(update_fields=["password"])

            total_cents, currency, priced_items = price_and_reserve_items(data["items"])

            order = Order.objects.create(
                user=customer,
                channel=Order.Channel.POS,
                status=Order.Status.DELIVERED,
                payment_status=Order.PaymentStatus.PAID,
                delivery_method=Order.DeliveryMethod.IN_STORE,
                shipping_address={"channel": "in_store"},
                subtotal_cents=total_cents,
                total_cents=total_cents,
                currency=currency,
            )
            for item in priced_items:
                item.order = order
            OrderItem.objects.bulk_create(priced_items)
            Payment.objects.create(
                order=order,
                method=Payment.Method.CASH if data["payment_method"] == "cash" else Payment.Method.CARD,
                provider="pos",
                provider_reference=f"pos-{order.id}",
                status=Payment.Status.SUCCEEDED,
                amount_cents=total_cents,
            )
            for event in (EVENT_PLACED, EVENT_PAID, Order.Status.DELIVERED):
                record_event(order, event, by=request.user, note="In-store sale")

        if data.get("customer_email"):
            send_order_confirmation_email.delay(str(order.id))

        return Response(OrderSerializer(order).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"], permission_classes=[permissions.IsAdminUser])
    def send_receipt(self, request, pk=None):
        # Not self.get_object(): get_queryset() scopes orders to the caller,
        # but staff need to email a receipt for any order (e.g. a POS sale
        # billed to the walk-in account, not the staff member's own).
        order = get_object_or_404(Order, pk=pk)
        serializer = SendReceiptSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        send_receipt_email.delay(str(order.id), serializer.validated_data["email"])
        return Response({"detail": "Receipt sent."})
