from datetime import timedelta

import pytest
from django.core import mail
from django.utils import timezone

import apps.orders.views as orders_views
from apps.core.factories import ProductVariantFactory
from apps.delivery.models import PickupStation
from apps.orders.models import SavedCart
from apps.orders.tasks import send_abandoned_cart_reminders

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def _no_op_order_side_effects(monkeypatch):
    for task in ("send_order_confirmation_email", "send_admin_new_order_notification", "sync_inventory_after_order"):
        monkeypatch.setattr(getattr(orders_views, task), "delay", lambda *a, **k: None)


def _put(client, items):
    return client.put("/api/v1/orders/cart/", {"items": items}, format="json")


def _age(user, hours, reminded=None):
    SavedCart.objects.filter(user=user).update(updated_at=timezone.now() - timedelta(hours=hours), reminded_at=reminded)


def test_cart_round_trips_with_current_product_details(auth_client):
    variant = ProductVariantFactory(product__price=25000)

    assert _put(auth_client, [{"variant": str(variant.id), "quantity": 2}]).status_code == 200
    items = auth_client.get("/api/v1/orders/cart/").data["items"]

    assert items == [{
        "variantId": str(variant.id), "productSlug": variant.product.slug, "productName": variant.product.name,
        "image": None, "categorySlug": variant.product.category.slug if variant.product.category else None,
        "unitPriceCents": 25000, "currency": variant.product.currency, "attributes": variant.attributes or {},
        "quantity": 2,
    }]


def test_hidden_products_drop_out_of_the_restored_cart(auth_client):
    variant = ProductVariantFactory()
    _put(auth_client, [{"variant": str(variant.id), "quantity": 1}])
    variant.product.is_active = False
    variant.product.save()

    assert auth_client.get("/api/v1/orders/cart/").data["items"] == []


def test_cart_requires_sign_in(api_client):
    assert api_client.get("/api/v1/orders/cart/").status_code == 401


def test_cart_rejects_invalid_lines(auth_client):
    assert _put(auth_client, [{"variant": "not-a-uuid", "quantity": 1}]).status_code == 400
    assert _put(auth_client, [{"variant": str(ProductVariantFactory().id), "quantity": 0}]).status_code == 400


def test_placing_an_order_empties_the_saved_cart(auth_client, user):
    variant = ProductVariantFactory(stock_quantity=5)
    _put(auth_client, [{"variant": str(variant.id), "quantity": 1}])
    station = PickupStation.objects.create(name="P", address="A")

    res = auth_client.post("/api/v1/orders/", {
        "items": [{"variant": str(variant.id), "quantity": 1}], "contact_phone": "0772123456",
        "delivery_method": "pickup", "pickup_station": str(station.id),
    }, format="json")

    assert res.status_code == 201
    assert SavedCart.objects.get(user=user).items == []


def test_reminder_goes_out_once_for_a_cart_left_a_day(auth_client, user):
    variant = ProductVariantFactory(product__name="Blue Kettle")
    _put(auth_client, [{"variant": str(variant.id), "quantity": 1}])
    _age(user, hours=25)

    assert send_abandoned_cart_reminders() == 1
    assert send_abandoned_cart_reminders() == 0  # not again for the same cart
    assert len(mail.outbox) == 1
    assert mail.outbox[0].to == [user.email]
    assert "Blue Kettle" in mail.outbox[0].body and "/cart" in mail.outbox[0].body


@pytest.mark.parametrize("hours", [2, 24 * 8])
def test_no_reminder_for_fresh_or_stale_carts(auth_client, user, hours):
    _put(auth_client, [{"variant": str(ProductVariantFactory().id), "quantity": 1}])
    _age(user, hours=hours)

    assert send_abandoned_cart_reminders() == 0


def test_changing_the_cart_earns_a_new_reminder(auth_client, user):
    first, second = ProductVariantFactory(), ProductVariantFactory()
    _put(auth_client, [{"variant": str(first.id), "quantity": 1}])
    _age(user, hours=30, reminded=timezone.now() - timedelta(hours=29))  # reminded about this version
    assert send_abandoned_cart_reminders() == 0

    _put(auth_client, [{"variant": str(second.id), "quantity": 1}])
    _age(user, hours=25, reminded=timezone.now() - timedelta(hours=29))
    assert send_abandoned_cart_reminders() == 1
