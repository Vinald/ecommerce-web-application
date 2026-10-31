import pytest

import apps.orders.views as orders_views
from apps.core.factories import ProductVariantFactory
from apps.orders.models import Order
from apps.payments.models import Payment
from apps.users.models import User

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def _no_op_confirmation_email(monkeypatch):
    monkeypatch.setattr(orders_views.send_order_confirmation_email, "delay", lambda *a, **k: None)
    monkeypatch.setattr(orders_views.send_receipt_email, "delay", lambda *a, **k: None)


def test_pos_sale_requires_staff(auth_client):
    variant = ProductVariantFactory()

    res = auth_client.post(
        "/api/v1/orders/pos/",
        {"payment_method": "cash", "items": [{"variant": str(variant.id), "quantity": 1}]},
        format="json",
    )

    assert res.status_code == 403


def test_pos_cash_sale_creates_paid_in_store_order(staff_client):
    variant = ProductVariantFactory(product__price=20000, stock_quantity=10)

    res = staff_client.post(
        "/api/v1/orders/pos/",
        {"payment_method": "cash", "items": [{"variant": str(variant.id), "quantity": 3}]},
        format="json",
    )

    assert res.status_code == 201
    assert res.data["status"] == "delivered"
    assert res.data["payment_status"] == "paid"
    assert res.data["delivery_method"] == "in_store"
    assert res.data["total_cents"] == 60000

    order = Order.objects.get(id=res.data["id"])
    assert order.channel == Order.Channel.POS
    assert order.user.email == "walkin@pos.local"

    variant.refresh_from_db()
    assert variant.stock_quantity == 7

    payment = Payment.objects.get(order=order)
    assert payment.status == Payment.Status.SUCCEEDED
    assert payment.provider == "pos"
    assert payment.method == Payment.Method.CASH
    assert payment.amount_cents == 60000


def test_pos_sale_with_customer_email_attaches_to_that_user(staff_client):
    variant = ProductVariantFactory()

    res = staff_client.post(
        "/api/v1/orders/pos/",
        {
            "customer_email": "repeat.customer@example.com",
            "payment_method": "card",
            "items": [{"variant": str(variant.id), "quantity": 1}],
        },
        format="json",
    )

    assert res.status_code == 201
    order = Order.objects.get(id=res.data["id"])
    assert order.user.email == "repeat.customer@example.com"
    assert User.objects.filter(email="repeat.customer@example.com").count() == 1


def test_pos_sale_reuses_existing_customer_account(staff_client, user):
    variant = ProductVariantFactory()

    res = staff_client.post(
        "/api/v1/orders/pos/",
        {
            "customer_email": user.email,
            "payment_method": "card",
            "items": [{"variant": str(variant.id), "quantity": 1}],
        },
        format="json",
    )

    assert res.status_code == 201
    order = Order.objects.get(id=res.data["id"])
    assert order.user_id == user.id
    assert User.objects.filter(email=user.email).count() == 1


def test_pos_sale_rejects_insufficient_stock(staff_client):
    variant = ProductVariantFactory(stock_quantity=1)

    res = staff_client.post(
        "/api/v1/orders/pos/",
        {"payment_method": "cash", "items": [{"variant": str(variant.id), "quantity": 2}]},
        format="json",
    )

    assert res.status_code == 400
    variant.refresh_from_db()
    assert variant.stock_quantity == 1


def test_pos_sale_requires_at_least_one_item(staff_client):
    res = staff_client.post("/api/v1/orders/pos/", {"payment_method": "cash", "items": []}, format="json")

    assert res.status_code == 400


def test_send_receipt_requires_staff(auth_client, other_user):
    from apps.core.factories import OrderFactory

    order = OrderFactory(user=other_user)

    res = auth_client.post(f"/api/v1/orders/{order.id}/send_receipt/", {"email": "x@example.com"}, format="json")

    assert res.status_code == 403


def test_send_receipt_dispatches_email_for_any_order(staff_client, other_user, monkeypatch):
    from apps.core.factories import OrderFactory

    mock_delay = []
    monkeypatch.setattr(
        orders_views.send_receipt_email, "delay", lambda *a, **k: mock_delay.append((a, k))
    )
    order = OrderFactory(user=other_user)

    res = staff_client.post(
        f"/api/v1/orders/{order.id}/send_receipt/", {"email": "customer@example.com"}, format="json"
    )

    assert res.status_code == 200
    assert mock_delay == [((str(order.id), "customer@example.com"), {})]


def test_send_receipt_rejects_invalid_email(staff_client):
    from apps.core.factories import OrderFactory

    order = OrderFactory()

    res = staff_client.post(f"/api/v1/orders/{order.id}/send_receipt/", {"email": "not-an-email"}, format="json")

    assert res.status_code == 400
