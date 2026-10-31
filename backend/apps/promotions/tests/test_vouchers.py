from datetime import timedelta

import pytest
from django.utils import timezone

import apps.orders.views as orders_views
from apps.core.factories import ProductVariantFactory
from apps.delivery.models import PickupStation
from apps.orders.models import Order
from apps.orders.services import transition_order
from apps.promotions.models import Voucher

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def _no_op_order_side_effects(monkeypatch):
    for task in ("send_order_confirmation_email", "send_admin_new_order_notification", "sync_inventory_after_order"):
        monkeypatch.setattr(getattr(orders_views, task), "delay", lambda *a, **k: None)


def _voucher(**kw):
    return Voucher.objects.create(**{"code": "save10", "kind": Voucher.Kind.PERCENT, "value": 10, **kw})


def _order(client, code, price=50000, qty=2):
    variant = ProductVariantFactory(product__price=price, stock_quantity=10)
    station = PickupStation.objects.create(name="Test Point", address="Plot 1", fee=0)
    body = {"items": [{"variant": str(variant.id), "quantity": qty}], "contact_phone": "0772123456",
            "delivery_method": "pickup", "pickup_station": str(station.id), "voucher_code": code}
    return client.post("/api/v1/orders/", body, format="json")


def _check(client, code, subtotal=100000):
    return client.post("/api/v1/promotions/vouchers/check/", {"code": code, "subtotal": subtotal}, format="json")


def test_codes_are_stored_uppercase_and_matched_case_insensitively(auth_client):
    _voucher()
    res = _check(auth_client, " Save10 ")
    assert res.status_code == 200
    assert res.data == {"code": "SAVE10", "description": "", "discount": 10000}


def test_percent_discount_respects_the_cap(auth_client):
    _voucher(value=50, max_discount=20000)
    assert _check(auth_client, "SAVE10").data["discount"] == 20000


def test_fixed_discount_never_exceeds_the_subtotal(auth_client):
    _voucher(kind=Voucher.Kind.FIXED, value=30000)
    assert _check(auth_client, "SAVE10", subtotal=20000).data["discount"] == 20000


@pytest.mark.parametrize(
    "kw, message",
    [
        ({"is_active": False}, "isn't valid"),
        ({"starts_at": timezone.now() + timedelta(days=1)}, "isn't valid"),
        ({"ends_at": timezone.now() - timedelta(days=1)}, "expired"),
        ({"usage_limit": 1, "times_used": 1}, "fully used"),
        ({"min_subtotal": 200000}, "at least UGX 200,000"),
    ],
)
def test_unusable_vouchers_explain_why(auth_client, kw, message):
    times_used = kw.pop("times_used", 0)
    v = _voucher(**kw)
    Voucher.objects.filter(pk=v.pk).update(times_used=times_used)
    res = _check(auth_client, "SAVE10")
    assert res.status_code == 400
    assert message in str(res.data["voucher_code"])


def test_check_requires_sign_in(api_client):
    _voucher()
    assert _check(api_client, "SAVE10").status_code == 401


def test_order_applies_the_discount_server_side_and_records_the_use(auth_client):
    v = _voucher()
    res = _order(auth_client, "save10")

    assert res.status_code == 201, res.data
    assert res.data["subtotal_cents"] == 100000
    assert res.data["discount_cents"] == 10000
    assert res.data["total_cents"] == 90000
    assert res.data["voucher"] == {"code": "SAVE10", "amount": 10000}
    v.refresh_from_db()
    assert v.times_used == 1


def test_a_customer_cannot_reuse_a_single_use_voucher(auth_client):
    _voucher()
    assert _order(auth_client, "SAVE10").status_code == 201
    second = _order(auth_client, "SAVE10")
    assert second.status_code == 400
    assert "already used" in str(second.data["voucher_code"])


def test_invalid_code_blocks_the_order_and_keeps_stock(auth_client):
    variant = ProductVariantFactory(product__price=1000, stock_quantity=3)
    res = auth_client.post(
        "/api/v1/orders/",
        {"items": [{"variant": str(variant.id), "quantity": 1}], "contact_phone": "0772123456",
         "delivery_method": "pickup", "pickup_station": str(PickupStation.objects.create(name="P", address="A").id),
         "voucher_code": "NOPE"},
        format="json",
    )
    assert res.status_code == 400
    variant.refresh_from_db()
    assert variant.stock_quantity == 3
    assert not Order.objects.exists()


def test_cancelling_gives_the_voucher_use_back(auth_client, user):
    v = _voucher()
    order = Order.objects.get(pk=_order(auth_client, "SAVE10").data["id"])

    transition_order(order, Order.Status.CANCELLED, by=user)

    v.refresh_from_db()
    assert v.times_used == 0
    assert _order(auth_client, "SAVE10").status_code == 201
