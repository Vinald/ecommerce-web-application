from unittest.mock import patch

import pytest

import apps.orders.views as orders_views
from apps.core.factories import OrderFactory, OrderItemFactory, ProductVariantFactory
from apps.delivery.models import DeliveryZone, PickupStation
from apps.orders.models import Order
from apps.orders.services import transition_order

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def _no_op_order_side_effects(monkeypatch):
    for task in ("send_order_confirmation_email", "send_admin_new_order_notification", "sync_inventory_after_order"):
        monkeypatch.setattr(getattr(orders_views, task), "delay", lambda *a, **k: None)


@pytest.fixture
def zone():
    return DeliveryZone.objects.create(name="Test Zone", fee=7000)


@pytest.fixture
def station():
    return PickupStation.objects.create(name="Test Point", address="Plot 1", fee=0)


ADDRESS = {"line1": "Plot 22 Bombo Road", "city": "Kampala", "country": "UG"}


def _order(client, **extra):
    variant = ProductVariantFactory(product__price=50000, stock_quantity=5)
    body = {"items": [{"variant": str(variant.id), "quantity": 2}], "contact_phone": "0772123456", **extra}
    return client.post("/api/v1/orders/", body, format="json"), variant


def test_delivery_options_lists_active_zones_and_stations(api_client, zone, station):
    DeliveryZone.objects.create(name="Hidden", fee=1, is_active=False)

    res = api_client.get("/api/v1/delivery/options/")

    assert res.status_code == 200
    names = [z["name"] for z in res.data["zones"]]
    assert "Test Zone" in names and "Hidden" not in names
    assert [s["name"] for s in res.data["pickup_stations"]] == ["Test Point"]


def test_home_delivery_adds_the_zone_fee_server_side(auth_client, zone):
    res, _ = _order(auth_client, delivery_method="delivery", delivery_zone=str(zone.id), shipping_address=ADDRESS,
                    total_cents=1, delivery_fee_cents=0)

    assert res.status_code == 201
    assert res.data["subtotal_cents"] == 100000
    assert res.data["delivery_fee_cents"] == 7000
    assert res.data["total_cents"] == 107000
    assert [e["status"] for e in res.data["events"]] == ["placed"]


def test_free_delivery_over_threshold(auth_client, zone, settings):
    settings.FREE_DELIVERY_THRESHOLD = 100000

    res, _ = _order(auth_client, delivery_zone=str(zone.id), shipping_address=ADDRESS)

    assert res.data["delivery_fee_cents"] == 0
    assert res.data["total_cents"] == 100000


def test_pickup_requires_a_station_and_needs_no_address(auth_client, station):
    missing, _ = _order(auth_client, delivery_method="pickup")
    assert missing.status_code == 400
    assert "pickup_station" in missing.data

    res, _ = _order(auth_client, delivery_method="pickup", pickup_station=str(station.id))
    assert res.status_code == 201
    assert res.data["pickup_station_detail"]["name"] == "Test Point"


def test_home_delivery_requires_a_zone_when_zones_exist(auth_client, zone):
    res, _ = _order(auth_client, shipping_address=ADDRESS)

    assert res.status_code == 400
    assert "delivery_zone" in res.data


def test_home_delivery_requires_an_address(auth_client, zone):
    res, _ = _order(auth_client, delivery_zone=str(zone.id))

    assert res.status_code == 400
    assert "shipping_address" in res.data


def test_customer_cannot_create_in_store_orders(auth_client):
    res, _ = _order(auth_client, delivery_method="in_store", shipping_address=ADDRESS)

    assert res.status_code == 400


def test_cancelling_restocks_items(auth_client, zone):
    res, variant = _order(auth_client, delivery_zone=str(zone.id), shipping_address=ADDRESS)
    variant.refresh_from_db()
    assert variant.stock_quantity == 3

    auth_client.post(f"/api/v1/orders/{res.data['id']}/cancel/")

    variant.refresh_from_db()
    assert variant.stock_quantity == 5


def test_lifecycle_rules():
    delivery = OrderFactory(status=Order.Status.PACKED, delivery_method=Order.DeliveryMethod.DELIVERY)
    pickup = OrderFactory(status=Order.Status.PACKED, delivery_method=Order.DeliveryMethod.PICKUP)

    with pytest.raises(Exception):
        transition_order(delivery, Order.Status.READY_FOR_PICKUP)
    with pytest.raises(Exception):
        transition_order(pickup, Order.Status.OUT_FOR_DELIVERY)
    with pytest.raises(Exception):
        transition_order(OrderFactory(status=Order.Status.DELIVERED), Order.Status.PACKED)

    transition_order(delivery, Order.Status.OUT_FOR_DELIVERY)
    transition_order(delivery, Order.Status.DELIVERED)
    assert list(delivery.events.values_list("status", flat=True)) == ["out_for_delivery", "delivered"]


def test_staff_status_endpoint(staff_client, auth_client, user):
    order = OrderFactory(user=user, status=Order.Status.PENDING)
    OrderItemFactory(order=order)

    assert auth_client.post(f"/api/v1/orders/{order.id}/status/", {"status": "confirmed"}).status_code == 403
    res = staff_client.post(f"/api/v1/orders/{order.id}/status/", {"status": "confirmed", "note": "Called customer"})

    assert res.status_code == 200
    assert res.data["status"] == "confirmed"
    assert res.data["events"][-1]["note"] == "Called customer"
    assert staff_client.post(f"/api/v1/orders/{order.id}/status/", {"status": "delivered"}).status_code == 400


@patch("apps.payments.views.verify_webhook")
def test_stripe_webhook_marks_paid_once_and_confirms(mock_verify, api_client):
    from apps.payments.models import Payment

    order = OrderFactory(status=Order.Status.PENDING)
    Payment.objects.create(order=order, provider_reference="pi_123", amount_cents=order.total_cents)
    mock_verify.return_value = {"type": "payment_intent.succeeded", "data": {"object": {"id": "pi_123"}}}

    for _ in range(2):  # Stripe retries webhooks
        assert api_client.post("/api/v1/payments/webhook/", b"{}", content_type="application/json").status_code == 200

    order.refresh_from_db()
    assert order.payment_status == Order.PaymentStatus.PAID
    assert order.status == Order.Status.CONFIRMED
    assert list(order.events.values_list("status", flat=True)) == ["paid", "confirmed"]
