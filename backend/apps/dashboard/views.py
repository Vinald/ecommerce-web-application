"""Staff-only API behind the /dashboard pages: today's numbers, the order queue, stock alerts."""

from datetime import timedelta

from django.conf import settings
from django.db.models import Count, Q, Sum
from django.db.models.functions import TruncDate
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import generics, permissions, serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from apps.catalog.models import ProductVariant
from apps.orders.models import Order, OrderItem
from apps.orders.serializers import OrderSerializer
from apps.orders.services import TRANSITIONS, mark_paid
from apps.returns.models import ReturnRequest

# Orders that still need someone to act on them, in the order staff work through them.
QUEUE_STATUSES = [
    Order.Status.PENDING,
    Order.Status.CONFIRMED,
    Order.Status.PACKED,
    Order.Status.OUT_FOR_DELIVERY,
    Order.Status.READY_FOR_PICKUP,
]


def _counted(queryset):
    """Orders that count as sales: not cancelled."""
    return queryset.exclude(status=Order.Status.CANCELLED)


@api_view(["GET"])
@permission_classes([permissions.IsAdminUser])
def summary(request):
    now = timezone.localtime()
    today = now.replace(hour=0, minute=0, second=0, microsecond=0)
    orders = Order.objects.all()

    today_sales = _counted(orders.filter(created_at__gte=today)).aggregate(count=Count("id"), revenue=Sum("total_cents"))
    queue = dict(orders.filter(status__in=QUEUE_STATUSES).values_list("status").annotate(n=Count("id")))

    since = today - timedelta(days=13)
    daily = {
        row["day"]: row
        for row in _counted(orders.filter(created_at__gte=since))
        .annotate(day=TruncDate("created_at"))
        .values("day")
        .annotate(orders=Count("id"), revenue=Sum("total_cents"))
    }
    series = []
    for i in range(14):
        day = (since + timedelta(days=i)).date()
        row = daily.get(day, {})
        series.append({"date": day.isoformat(), "orders": row.get("orders", 0), "revenue": row.get("revenue") or 0})

    low_stock = (
        ProductVariant.objects.filter(product__is_active=True, stock_quantity__lte=settings.LOW_STOCK_THRESHOLD)
        .select_related("product")
        .order_by("stock_quantity", "product__name")[:10]
    )
    best_sellers = (
        OrderItem.objects.filter(order__created_at__gte=today - timedelta(days=30))
        .exclude(order__status=Order.Status.CANCELLED)
        .values("variant__product__name", "variant__product__slug")
        .annotate(units=Sum("quantity"))
        .order_by("-units")[:5]
    )

    return Response({
        "today": {"orders": today_sales["count"], "revenue": today_sales["revenue"] or 0},
        "queue": {status: queue.get(status, 0) for status in QUEUE_STATUSES},
        "awaiting_payment": orders.filter(
            payment_status=Order.PaymentStatus.UNPAID, status__in=QUEUE_STATUSES
        ).count(),
        "open_returns": ReturnRequest.objects.filter(
            status__in=[ReturnRequest.Status.REQUESTED, ReturnRequest.Status.APPROVED, ReturnRequest.Status.RECEIVED]
        ).count(),
        "last_14_days": series,
        "low_stock": [
            {
                "sku": v.sku,
                "product": v.product.name,
                "slug": v.product.slug,
                "attributes": v.attributes or {},
                "stock": v.stock_quantity,
            }
            for v in low_stock
        ],
        "best_sellers": [
            {"product": b["variant__product__name"], "slug": b["variant__product__slug"], "units": b["units"]}
            for b in best_sellers
        ],
    })


class StaffOrderListSerializer(serializers.ModelSerializer):
    customer = serializers.SerializerMethodField()
    payment_method = serializers.CharField(source="payment.method", default=None)
    item_count = serializers.IntegerField(read_only=True)
    next_statuses = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            "id", "status", "payment_status", "payment_method", "delivery_method", "channel", "customer",
            "contact_phone", "item_count", "total_cents", "currency", "next_statuses", "created_at",
        ]

    def get_customer(self, order):
        user = order.user
        return {"email": user.email, "name": f"{user.first_name} {user.last_name}".strip()}

    def get_next_statuses(self, order):
        return sorted(TRANSITIONS.get(order.status, set()))


class StaffOrderListView(generics.ListAPIView):
    """Every order, newest first. ?status=pending|...|open, ?q= matches order number, email, name or phone."""

    serializer_class = StaffOrderListSerializer
    permission_classes = [permissions.IsAdminUser]

    def get_queryset(self):
        qs = (
            Order.objects.select_related("user", "payment")
            .annotate(item_count=Sum("items__quantity"))
            .order_by("-created_at")
        )
        status = self.request.query_params.get("status")
        if status == "open":
            qs = qs.filter(status__in=QUEUE_STATUSES)
        elif status == "unpaid":
            qs = qs.filter(payment_status=Order.PaymentStatus.UNPAID, status__in=QUEUE_STATUSES)
        elif status:
            qs = qs.filter(status=status)
        q = self.request.query_params.get("q", "").strip().lstrip("#")
        if q:
            match = (
                Q(user__email__icontains=q)
                | Q(user__first_name__icontains=q)
                | Q(user__last_name__icontains=q)
                | Q(contact_phone__icontains=q)
            )
            if len(q) >= 4 and all(c in "0123456789abcdef-" for c in q.lower()):
                match |= Q(id__istartswith=q)  # order numbers are shown as the first 8 characters of the id
            qs = qs.filter(match)
        return qs


class StaffOrderSerializer(OrderSerializer):
    customer = serializers.SerializerMethodField()
    next_statuses = serializers.SerializerMethodField()

    class Meta(OrderSerializer.Meta):
        fields = [*OrderSerializer.Meta.fields, "customer", "channel", "next_statuses"]

    get_customer = StaffOrderListSerializer.get_customer
    get_next_statuses = StaffOrderListSerializer.get_next_statuses


class StaffOrderDetailView(generics.RetrieveAPIView):
    serializer_class = StaffOrderSerializer
    permission_classes = [permissions.IsAdminUser]
    queryset = Order.objects.select_related("user", "delivery_zone", "pickup_station").prefetch_related(
        "items__variant__product__images", "events"
    )


@api_view(["POST"])
@permission_classes([permissions.IsAdminUser])
def mark_order_paid(request, pk):
    """Staff: record a cash, pickup or bank transfer payment."""
    order = get_object_or_404(Order, pk=pk)
    if order.payment_status == Order.PaymentStatus.PAID:
        raise serializers.ValidationError({"detail": "This order is already paid."})
    if order.status == Order.Status.CANCELLED:
        raise serializers.ValidationError({"detail": "This order was cancelled."})
    note = str(request.data.get("note", ""))[:255] or "Marked paid by staff"
    mark_paid(order, by=request.user, note=note)
    return Response(StaffOrderSerializer(order).data)
