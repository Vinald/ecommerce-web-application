"""Numbers for the store snapshot on the admin home page."""

from django import template
from django.conf import settings
from django.db.models import Sum
from django.urls import reverse
from django.utils import timezone

register = template.Library()


@register.inclusion_tag("admin/store_stats.html")
def store_stats():
    from apps.catalog.models import ProductVariant
    from apps.orders.models import Order
    from apps.returns.models import ReturnRequest

    today = timezone.localtime().replace(hour=0, minute=0, second=0, microsecond=0)
    open_statuses = ["pending", "confirmed", "packed", "out_for_delivery", "ready_for_pickup"]
    sales = Order.objects.filter(created_at__gte=today).exclude(status=Order.Status.CANCELLED)
    orders_url = reverse("admin:orders_order_changelist")
    return {
        "stats": [
            {"label": "Sales today", "value": f"UGX {sales.aggregate(t=Sum('total_cents'))['t'] or 0:,}",
             "hint": f"{sales.count()} order(s)", "url": f"{orders_url}?created_at__gte={today.date()}"},
            {"label": "Pending confirmation", "value": Order.objects.filter(status=Order.Status.PENDING).count(),
             "url": f"{orders_url}?status__exact=pending"},
            {"label": "Open orders", "value": Order.objects.filter(status__in=open_statuses).count(),
             "url": f"{orders_url}?status__in={','.join(open_statuses)}"},
            {"label": "Awaiting payment",
             "value": Order.objects.filter(payment_status="unpaid", status__in=open_statuses).count(),
             "url": f"{orders_url}?payment_status__exact=unpaid&status__in={','.join(open_statuses)}"},
            {"label": "Open returns",
             "value": ReturnRequest.objects.filter(status__in=["requested", "approved", "received"]).count(),
             "url": reverse("admin:returns_returnrequest_changelist") + "?status__in=requested,approved,received"},
            {"label": "Low stock",
             "value": ProductVariant.objects.filter(
                 product__is_active=True, stock_quantity__lte=settings.LOW_STOCK_THRESHOLD
             ).count(),
             "hint": f"{settings.LOW_STOCK_THRESHOLD} or fewer left",
             "url": reverse("admin:catalog_productvariant_changelist") + "?low_stock=yes"},
        ],
        "dashboard_url": f"{settings.FRONTEND_URL}/dashboard",
    }
