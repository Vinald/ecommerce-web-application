import pytest

import apps.orders.views as orders_views
from apps.core.factories import OrderFactory, ProductVariantFactory
from apps.orders.models import Order

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def _no_op_order_side_effects(monkeypatch):
    """Order creation fires Celery tasks (email, inventory sync); keep tests hermetic."""
    monkeypatch.setattr(orders_views.send_order_confirmation_email, "delay", lambda *a, **k: None)
    monkeypatch.setattr(orders_views.send_admin_new_order_notification, "delay", lambda *a, **k: None)
    monkeypatch.setattr(orders_views.sync_inventory_after_order, "delay", lambda *a, **k: None)


@pytest.fixture(autouse=True)
def _store_without_delivery_zones():
    """These tests are about item pricing and stock; delivery fees are covered in test_delivery_and_tracking."""
    from apps.delivery.models import DeliveryZone

    DeliveryZone.objects.update(is_active=False)


def _shipping_address():
    return {"line1": "123 Test St", "city": "Kampala", "postal_code": "256", "country": "UG"}


def test_order_creation_requires_authentication(api_client):
    res = api_client.post(
        "/api/v1/orders/",
        {"shipping_address": _shipping_address(), "items": []},
        format="json",
    )
    assert res.status_code == 401


def test_order_creation_computes_price_from_variant_ignoring_client_input(auth_client):
    variant = ProductVariantFactory(product__price=50000)

    res = auth_client.post(
        "/api/v1/orders/",
        {
            "shipping_address": _shipping_address(),
            # A client-supplied price/total should be impossible to send via this
            # serializer at all (total_cents/unit_price are read-only), but
            # even if extra fields are sent they must be ignored.
            "total_cents": 1,
            "items": [{"variant": str(variant.id), "quantity": 2, "unit_price": 1}],
        },
        format="json",
    )

    assert res.status_code == 201
    assert res.data["total_cents"] == 100000  # 50000 * 2, not the tampered value
    assert res.data["items"][0]["unit_price"] == 50000


def test_order_creation_uses_variant_price_override_when_set(auth_client):
    variant = ProductVariantFactory(product__price=50000, price_override_cents=30000)

    res = auth_client.post(
        "/api/v1/orders/",
        {"shipping_address": _shipping_address(), "items": [{"variant": str(variant.id), "quantity": 1}]},
        format="json",
    )

    assert res.status_code == 201
    assert res.data["total_cents"] == 30000


def test_order_creation_rejects_insufficient_stock(auth_client):
    variant = ProductVariantFactory(stock_quantity=1)

    res = auth_client.post(
        "/api/v1/orders/",
        {"shipping_address": _shipping_address(), "items": [{"variant": str(variant.id), "quantity": 2}]},
        format="json",
    )

    assert res.status_code == 400
    variant.refresh_from_db()
    assert variant.stock_quantity == 1


def test_order_creation_decrements_stock(auth_client):
    variant = ProductVariantFactory(stock_quantity=10)

    res = auth_client.post(
        "/api/v1/orders/",
        {"shipping_address": _shipping_address(), "items": [{"variant": str(variant.id), "quantity": 3}]},
        format="json",
    )

    assert res.status_code == 201
    variant.refresh_from_db()
    assert variant.stock_quantity == 7


def test_order_creation_rejects_inactive_product(auth_client):
    variant = ProductVariantFactory(product__is_active=False)

    res = auth_client.post(
        "/api/v1/orders/",
        {"shipping_address": _shipping_address(), "items": [{"variant": str(variant.id), "quantity": 1}]},
        format="json",
    )

    assert res.status_code == 400


def test_order_creation_requires_at_least_one_item(auth_client):
    res = auth_client.post(
        "/api/v1/orders/", {"shipping_address": _shipping_address(), "items": []}, format="json"
    )
    assert res.status_code == 400


def test_order_creation_defaults_to_pending_status(auth_client):
    variant = ProductVariantFactory()

    res = auth_client.post(
        "/api/v1/orders/",
        {"shipping_address": _shipping_address(), "items": [{"variant": str(variant.id), "quantity": 1}]},
        format="json",
    )

    assert res.data["status"] == "pending"


def test_order_creation_ignores_client_supplied_status(auth_client):
    variant = ProductVariantFactory()

    res = auth_client.post(
        "/api/v1/orders/",
        {
            "shipping_address": _shipping_address(),
            "status": "paid",
            "items": [{"variant": str(variant.id), "quantity": 1}],
        },
        format="json",
    )

    assert res.data["status"] == "pending"


def test_order_list_only_shows_current_users_orders(auth_client, user, other_user):
    OrderFactory(user=user)
    OrderFactory(user=other_user)

    res = auth_client.get("/api/v1/orders/")

    assert res.status_code == 200
    assert res.data["count"] == 1


def test_cannot_view_another_users_order(auth_client, other_user):
    other_order = OrderFactory(user=other_user)

    res = auth_client.get(f"/api/v1/orders/{other_order.id}/")

    assert res.status_code == 404


def test_cancel_pending_order_succeeds(auth_client, user):
    order = OrderFactory(user=user, status=Order.Status.PENDING)

    res = auth_client.post(f"/api/v1/orders/{order.id}/cancel/")

    assert res.status_code == 200
    assert res.data["status"] == "cancelled"
    order.refresh_from_db()
    assert order.status == Order.Status.CANCELLED


def test_cannot_cancel_paid_or_packed_order(auth_client, user):
    paid = OrderFactory(user=user, status=Order.Status.CONFIRMED, payment_status=Order.PaymentStatus.PAID)
    packed = OrderFactory(user=user, status=Order.Status.PACKED)

    for order in (paid, packed):
        assert auth_client.post(f"/api/v1/orders/{order.id}/cancel/").status_code == 400
        before = order.status
        order.refresh_from_db()
        assert order.status == before


def test_cannot_cancel_another_users_order(auth_client, other_user):
    other_order = OrderFactory(user=other_user, status=Order.Status.PENDING)

    res = auth_client.post(f"/api/v1/orders/{other_order.id}/cancel/")

    assert res.status_code == 404
    other_order.refresh_from_db()
    assert other_order.status == Order.Status.PENDING
