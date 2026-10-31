"""Sales reports for the owner: totals, by day, category, payment method and channel, plus a CSV of orders."""

import csv
from datetime import date, datetime, time, timedelta

from django.db.models import Count, DecimalField, F, Sum
from django.db.models.functions import Coalesce, TruncDate
from django.http import HttpResponse
from django.utils import timezone
from rest_framework import permissions, serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from apps.orders.models import Order, OrderItem
from apps.returns.models import ReturnRequest

MAX_DAYS = 366


def _period(request):
    """[start, end) as aware datetimes from ?from=YYYY-MM-DD&to=YYYY-MM-DD (inclusive dates); default last 30 days."""
    today = timezone.localdate()
    try:
        end_day = date.fromisoformat(request.query_params.get("to") or today.isoformat())
        start_day = date.fromisoformat(request.query_params.get("from") or (end_day - timedelta(days=29)).isoformat())
    except ValueError:
        raise serializers.ValidationError({"detail": "Dates must look like 2026-10-31."})
    if start_day > end_day:
        raise serializers.ValidationError({"detail": "The start date must be before the end date."})
    if (end_day - start_day).days >= MAX_DAYS:
        raise serializers.ValidationError({"detail": "Choose a period of a year or less."})
    tz = timezone.get_current_timezone()
    start = timezone.make_aware(datetime.combine(start_day, time.min), tz)
    end = timezone.make_aware(datetime.combine(end_day + timedelta(days=1), time.min), tz)
    return start_day, end_day, start, end


def _sales(start, end):
    return Order.objects.filter(created_at__gte=start, created_at__lt=end).exclude(status=Order.Status.CANCELLED)


@api_view(["GET"])
@permission_classes([permissions.IsAdminUser])
def sales_report(request):
    start_day, end_day, start, end = _period(request)
    orders = _sales(start, end)
    totals = orders.aggregate(
        orders=Count("id"),
        revenue=Coalesce(Sum("total_cents"), 0),
        subtotal=Coalesce(Sum("subtotal_cents"), 0),
        delivery_fees=Coalesce(Sum("delivery_fee_cents"), 0),
        discounts=Coalesce(Sum("discount_cents"), 0),
    )
    items = OrderItem.objects.filter(order__in=orders)
    totals["units"] = items.aggregate(n=Coalesce(Sum("quantity"), 0))["n"]
    totals["average_order"] = totals["revenue"] // totals["orders"] if totals["orders"] else 0
    totals["refunds"] = ReturnRequest.objects.filter(
        status=ReturnRequest.Status.REFUNDED, updated_at__gte=start, updated_at__lt=end
    ).aggregate(t=Coalesce(Sum("refund_amount"), 0))["t"]
    totals["cancelled"] = Order.objects.filter(
        created_at__gte=start, created_at__lt=end, status=Order.Status.CANCELLED
    ).count()

    daily = {
        row["day"]: row
        for row in orders.annotate(day=TruncDate("created_at")).values("day").annotate(
            orders=Count("id"), revenue=Sum("total_cents")
        )
    }
    by_day = []
    day = start_day
    while day <= end_day:
        row = daily.get(day, {})
        by_day.append({"date": day.isoformat(), "orders": row.get("orders", 0), "revenue": row.get("revenue") or 0})
        day += timedelta(days=1)

    line_total = Sum(F("quantity") * F("unit_price"), output_field=DecimalField(max_digits=14, decimal_places=0))
    by_category = [
        {"category": row["category"] or "Uncategorised", "units": row["units"], "revenue": int(row["revenue"] or 0)}
        for row in items.values(category=F("variant__product__category__name"))
        .annotate(units=Sum("quantity"), revenue=line_total)
        .order_by("-revenue")[:15]
    ]
    by_payment = [
        {"method": row["payment__method"] or "none", "orders": row["orders"], "revenue": row["revenue"]}
        for row in orders.values("payment__method").annotate(orders=Count("id"), revenue=Sum("total_cents")).order_by("-revenue")
    ]
    by_channel = list(orders.values("channel").annotate(orders=Count("id"), revenue=Sum("total_cents")).order_by("-revenue"))

    return Response({
        "from": start_day.isoformat(),
        "to": end_day.isoformat(),
        "totals": totals,
        "by_day": by_day,
        "by_category": by_category,
        "by_payment_method": by_payment,
        "by_channel": by_channel,
    })


@api_view(["GET"])
@permission_classes([permissions.IsAdminUser])
def orders_csv(request):
    """Every order in the period (cancelled included, for the books), one row each."""
    start_day, end_day, start, end = _period(request)
    orders = (
        Order.objects.filter(created_at__gte=start, created_at__lt=end)
        .select_related("user", "payment", "delivery_zone", "pickup_station")
        .annotate(units=Sum("items__quantity"))
        .order_by("created_at")
    )
    response = HttpResponse(content_type="text/csv; charset=utf-8")
    response["Content-Disposition"] = f'attachment; filename="orders-{start_day}-to-{end_day}.csv"'
    response.write("﻿")  # BOM so Excel opens UTF-8 names correctly
    writer = csv.writer(response)
    writer.writerow([
        "Order", "Date", "Customer", "Email", "Phone", "Status", "Payment status", "Payment method", "Channel",
        "Delivery", "Zone / pickup", "Units", "Subtotal", "Delivery fee", "Discount", "Total", "Currency",
    ])
    for o in orders:
        payment = getattr(o, "payment", None)
        writer.writerow([
            str(o.id)[:8],
            timezone.localtime(o.created_at).strftime("%Y-%m-%d %H:%M"),
            _safe(f"{o.user.first_name} {o.user.last_name}".strip()),
            _safe(o.user.email),
            _safe(o.contact_phone),
            o.get_status_display(),
            o.get_payment_status_display(),
            payment.get_method_display() if payment else "",
            o.get_channel_display(),
            o.get_delivery_method_display(),
            _safe((o.delivery_zone or o.pickup_station).name if (o.delivery_zone or o.pickup_station) else ""),
            o.units or 0,
            o.subtotal_cents,
            o.delivery_fee_cents,
            o.discount_cents,
            o.total_cents,
            o.currency,
        ])
    return response


def _safe(value: str) -> str:
    """Stop spreadsheet formula injection from customer-entered text (e.g. a name starting with '=')."""
    return f"'{value}" if value and value[0] in "=+-@\t\r" else value
