from datetime import timedelta

import pytest
from django.utils import timezone

from apps.core.factories import OrderFactory, OrderItemFactory, ProductVariantFactory, UserFactory
from apps.orders.models import Order

pytestmark = pytest.mark.django_db


@pytest.mark.parametrize(
    "url",
    ["/api/v1/dashboard/summary/", "/api/v1/dashboard/orders/"],
)
def test_customers_cannot_see_the_dashboard(auth_client, url):
    assert auth_client.get(url).status_code == 403


def test_summary_counts_todays_sales_queue_and_low_stock(staff_client):
    OrderFactory(total_cents=30000)  # pending
    OrderFactory(total_cents=20000, status=Order.Status.PACKED, payment_status=Order.PaymentStatus.PAID)
    OrderFactory(total_cents=99999, status=Order.Status.CANCELLED)  # not a sale
    old = OrderFactory(total_cents=50000, status=Order.Status.DELIVERED)
    Order.objects.filter(pk=old.pk).update(created_at=timezone.now() - timedelta(days=3))
    low = ProductVariantFactory(stock_quantity=2)
    ProductVariantFactory(stock_quantity=40)

    data = staff_client.get("/api/v1/dashboard/summary/").data

    assert data["today"] == {"orders": 2, "revenue": 50000}
    assert data["queue"]["pending"] == 1 and data["queue"]["packed"] == 1
    assert data["awaiting_payment"] == 1
    assert len(data["last_14_days"]) == 14
    assert sum(d["revenue"] for d in data["last_14_days"]) == 100000
    assert [v["sku"] for v in data["low_stock"]] == [low.sku]


def test_best_sellers_rank_by_units_and_skip_cancelled_orders(staff_client):
    popular, other = ProductVariantFactory(product__name="Popular"), ProductVariantFactory(product__name="Other")
    OrderItemFactory(order=OrderFactory(), variant=popular, quantity=5)
    OrderItemFactory(order=OrderFactory(), variant=other, quantity=2)
    OrderItemFactory(order=OrderFactory(status=Order.Status.CANCELLED), variant=other, quantity=50)

    best = staff_client.get("/api/v1/dashboard/summary/").data["best_sellers"]

    assert [(b["product"], b["units"]) for b in best] == [("Popular", 5), ("Other", 2)]


def test_order_queue_lists_every_customer_and_filters(staff_client):
    alice = UserFactory(email="alice@example.com", first_name="Alice")
    pending = OrderFactory(user=alice, contact_phone="0772111222")
    OrderFactory(status=Order.Status.DELIVERED)
    OrderFactory(status=Order.Status.CANCELLED)

    everything = staff_client.get("/api/v1/dashboard/orders/").data
    assert everything["count"] == 3

    open_orders = staff_client.get("/api/v1/dashboard/orders/?status=open").data["results"]
    assert [o["id"] for o in open_orders] == [str(pending.id)]
    assert open_orders[0]["customer"]["email"] == "alice@example.com"
    assert open_orders[0]["next_statuses"] == ["cancelled", "confirmed"]

    for q in ("alice", "0772111", str(pending.id)[:8], f"#{str(pending.id)[:8]}"):
        results = staff_client.get("/api/v1/dashboard/orders/", {"q": q}).data["results"]
        assert [o["id"] for o in results] == [str(pending.id)], q


def test_staff_order_detail_includes_customer(staff_client):
    order = OrderFactory(user=UserFactory(email="bob@example.com"))

    data = staff_client.get(f"/api/v1/dashboard/orders/{order.id}/").data

    assert data["customer"]["email"] == "bob@example.com"
    assert data["next_statuses"] == ["cancelled", "confirmed"]


def test_mark_paid_confirms_a_pending_order_once(staff_client):
    order = OrderFactory()

    res = staff_client.post(f"/api/v1/dashboard/orders/{order.id}/mark-paid/", {"note": "Cash at pickup"})

    assert res.status_code == 200
    assert res.data["payment_status"] == "paid" and res.data["status"] == "confirmed"
    assert "Cash at pickup" in [e["note"] for e in res.data["events"]]
    assert staff_client.post(f"/api/v1/dashboard/orders/{order.id}/mark-paid/").status_code == 400


def test_low_stock_alert_emails_the_owner(settings, mailoutbox):
    from apps.inventory.tasks import send_low_stock_alert

    settings.ADMIN_EMAIL = "owner@example.com"
    ProductVariantFactory(stock_quantity=0, product__name="Empty Kettle")
    ProductVariantFactory(stock_quantity=30)

    assert send_low_stock_alert() == 1
    assert mailoutbox[0].to == ["owner@example.com"]
    assert "Empty Kettle" in mailoutbox[0].body and "OUT OF STOCK" in mailoutbox[0].body

    settings.ADMIN_EMAIL = ""
    assert send_low_stock_alert() == 0
