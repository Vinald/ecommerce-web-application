import csv
import io
from datetime import timedelta

import pytest
from django.utils import timezone

from apps.core.factories import OrderFactory, OrderItemFactory, ProductVariantFactory, UserFactory
from apps.orders.models import Order

pytestmark = pytest.mark.django_db


def _backdate(order, days):
    Order.objects.filter(pk=order.pk).update(created_at=timezone.now() - timedelta(days=days))


def test_sales_report_totals_and_breakdowns(staff_client):
    phone = ProductVariantFactory(product__category__name="Phones")
    a = OrderFactory(total_cents=100000, subtotal_cents=95000, delivery_fee_cents=5000)
    OrderItemFactory(order=a, variant=phone, quantity=2, unit_price=47500)
    b = OrderFactory(total_cents=50000, subtotal_cents=50000, channel=Order.Channel.POS)
    OrderItemFactory(order=b, variant=phone, quantity=1, unit_price=50000)
    OrderFactory(total_cents=70000, status=Order.Status.CANCELLED)
    _backdate(OrderFactory(total_cents=999999), days=40)  # outside the default 30 days

    data = staff_client.get("/api/v1/dashboard/reports/sales/").data

    t = data["totals"]
    assert (t["orders"], t["revenue"], t["units"], t["average_order"], t["cancelled"]) == (2, 150000, 3, 75000, 1)
    assert t["delivery_fees"] == 5000
    assert len(data["by_day"]) == 30
    assert data["by_category"] == [{"category": "Phones", "units": 3, "revenue": 145000}]
    assert {c["channel"]: c["revenue"] for c in data["by_channel"]} == {"online": 100000, "pos": 50000}


def test_custom_period_and_validation(staff_client):
    _backdate(OrderFactory(total_cents=40000), days=40)
    day = (timezone.localdate() - timedelta(days=40)).isoformat()

    data = staff_client.get("/api/v1/dashboard/reports/sales/", {"from": day, "to": day}).data
    assert data["totals"]["revenue"] == 40000 and len(data["by_day"]) == 1

    assert staff_client.get("/api/v1/dashboard/reports/sales/", {"from": "31/10/2026"}).status_code == 400
    assert staff_client.get("/api/v1/dashboard/reports/sales/", {"from": "2026-10-31", "to": "2026-10-01"}).status_code == 400
    assert staff_client.get("/api/v1/dashboard/reports/sales/", {"from": "2024-01-01", "to": "2026-01-01"}).status_code == 400


def test_orders_csv_includes_cancelled_and_neutralises_formulas(staff_client):
    OrderFactory(user=UserFactory(first_name="=HYPERLINK(1)", last_name=""), total_cents=12000)
    OrderFactory(status=Order.Status.CANCELLED)

    res = staff_client.get("/api/v1/dashboard/reports/orders.csv")

    assert res.status_code == 200 and res["Content-Type"].startswith("text/csv")
    assert "attachment" in res["Content-Disposition"]
    rows = list(csv.reader(io.StringIO(res.content.decode("utf-8-sig"))))
    assert rows[0][0] == "Order" and len(rows) == 3
    assert "'=HYPERLINK(1)" in [r[2] for r in rows[1:]]
    assert "Cancelled" in [r[5] for r in rows[1:]]


def test_reports_are_staff_only(auth_client):
    assert auth_client.get("/api/v1/dashboard/reports/sales/").status_code == 403
    assert auth_client.get("/api/v1/dashboard/reports/orders.csv").status_code == 403
