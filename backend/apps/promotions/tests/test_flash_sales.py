from datetime import timedelta

import pytest
from django.utils import timezone

import apps.orders.views as orders_views
from apps.core.factories import ProductVariantFactory
from apps.delivery.models import PickupStation
from apps.orders.models import Order
from apps.orders.services import transition_order
from apps.promotions.models import FlashSale

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def _no_op_order_side_effects(monkeypatch):
    for task in ("send_order_confirmation_email", "send_admin_new_order_notification", "sync_inventory_after_order"):
        monkeypatch.setattr(getattr(orders_views, task), "delay", lambda *a, **k: None)


@pytest.fixture
def variant():
    return ProductVariantFactory(product__price=100000, product__compare_at_price=None, stock_quantity=50)


def _sale(product, **kw):
    now = timezone.now()
    defaults = {"sale_price": 70000, "starts_at": now - timedelta(hours=1), "ends_at": now + timedelta(hours=5),
                "quantity": 10}
    return FlashSale.objects.create(product=product, **{**defaults, **kw})


def _order(client, variant, qty):
    station = PickupStation.objects.create(name="Point", address="Plot 1", fee=0)
    body = {"items": [{"variant": str(variant.id), "quantity": qty}], "contact_phone": "0772123456",
            "delivery_method": "pickup", "pickup_station": str(station.id)}
    return client.post("/api/v1/orders/", body, format="json")


def test_live_sale_shows_as_the_price_with_the_normal_price_struck_through(api_client, variant):
    _sale(variant.product)

    data = api_client.get(f"/api/v1/catalog/products/{variant.product.slug}/").data

    assert data["price"] == 70000
    assert data["compare_at_price"] == 100000
    assert data["flash_sale"]["sold"] == 0 and data["flash_sale"]["quantity"] == 10


@pytest.mark.parametrize(
    "kw",
    [
        {"starts_at": timezone.now() + timedelta(hours=1)},
        {"ends_at": timezone.now() - timedelta(minutes=1)},
        {"is_active": False},
    ],
)
def test_upcoming_ended_or_disabled_sales_leave_the_normal_price(api_client, variant, kw):
    _sale(variant.product, **kw)

    data = api_client.get(f"/api/v1/catalog/products/{variant.product.slug}/").data

    assert data["price"] == 100000
    assert data["flash_sale"] is None


def test_sold_out_sale_reverts_to_the_normal_price(api_client, variant):
    sale = _sale(variant.product)
    FlashSale.objects.filter(pk=sale.pk).update(sold=10)

    assert api_client.get(f"/api/v1/catalog/products/{variant.product.slug}/").data["price"] == 100000


def test_flash_sale_rail_lists_live_sales_ending_soonest_first(api_client):
    later = ProductVariantFactory(product__price=50000).product
    sooner = ProductVariantFactory(product__price=50000).product
    ended = ProductVariantFactory(product__price=50000).product
    _sale(later, sale_price=40000, ends_at=timezone.now() + timedelta(days=2))
    _sale(sooner, sale_price=40000, ends_at=timezone.now() + timedelta(hours=2))
    _sale(ended, sale_price=40000, ends_at=timezone.now() - timedelta(hours=1))

    res = api_client.get("/api/v1/promotions/flash-sales/")

    assert res.status_code == 200
    assert [p["slug"] for p in res.data["results"]] == [sooner.slug, later.slug]


def test_orders_are_priced_at_the_sale_price_and_count_towards_the_cap(auth_client, variant):
    sale = _sale(variant.product)

    res = _order(auth_client, variant, 3)

    assert res.status_code == 201, res.data
    assert res.data["subtotal_cents"] == 210000
    sale.refresh_from_db()
    assert sale.sold == 3


def test_cannot_buy_more_than_what_is_left_at_the_sale_price(auth_client, variant):
    sale = _sale(variant.product)
    FlashSale.objects.filter(pk=sale.pk).update(sold=8)

    res = _order(auth_client, variant, 3)

    assert res.status_code == 400
    assert "Only 2 left at the flash sale price" in str(res.data)
    variant.refresh_from_db()
    assert variant.stock_quantity == 50  # nothing reserved


def test_cancelling_puts_the_units_back_on_sale(auth_client, user, variant):
    sale = _sale(variant.product)
    order = Order.objects.get(pk=_order(auth_client, variant, 4).data["id"])

    transition_order(order, Order.Status.CANCELLED, by=user)

    sale.refresh_from_db()
    assert sale.sold == 0
