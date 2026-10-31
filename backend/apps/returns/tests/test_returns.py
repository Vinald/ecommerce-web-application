import io
import json
from datetime import timedelta

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone
from PIL import Image

from apps.core.factories import OrderFactory, OrderItemFactory, ProductVariantFactory
from apps.orders.models import Order, OrderEvent
from apps.returns.models import ReturnRequest

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def _media(settings, tmp_path):
    settings.MEDIA_ROOT = tmp_path


@pytest.fixture
def delivered(user):
    order = OrderFactory(user=user, status=Order.Status.DELIVERED, payment_status=Order.PaymentStatus.PAID,
                         total_cents=100000)
    variant = ProductVariantFactory(stock_quantity=3)
    item = OrderItemFactory(order=order, variant=variant, quantity=2, unit_price=50000)
    OrderEvent.objects.create(order=order, status=Order.Status.DELIVERED)
    return order, item


def _photo(name="p.png"):
    buf = io.BytesIO()
    Image.new("RGB", (10, 10), "red").save(buf, "PNG")
    return SimpleUploadedFile(name, buf.getvalue(), content_type="image/png")


def _request(client, order, items, **extra):
    data = {"order": str(order.id), "reason": "damaged", "details": "Cracked screen", "items": json.dumps(items), **extra}
    return client.post("/api/v1/returns/", data, format="multipart")


def test_customer_requests_a_return_with_photos(auth_client, delivered, mailoutbox, django_capture_on_commit_callbacks):
    order, item = delivered

    with django_capture_on_commit_callbacks(execute=True):
        res = _request(auth_client, order, [{"order_item": item.id, "quantity": 1}], photos=[_photo()])

    assert res.status_code == 201, res.data
    assert res.data["status"] == "requested"
    assert res.data["items"][0]["quantity"] == 1 and len(res.data["photos"]) == 1
    assert "received your return request" in mailoutbox[0].body
    assert auth_client.get(f"/api/v1/orders/{order.id}/").data["returnable_until"] is not None


def test_cannot_return_more_than_was_bought_across_requests(auth_client, delivered):
    order, item = delivered
    assert _request(auth_client, order, [{"order_item": item.id, "quantity": 2}]).status_code == 201

    res = _request(auth_client, order, [{"order_item": item.id, "quantity": 1}])

    assert res.status_code == 400
    assert "at most 0" in str(res.data["items"])


def test_return_window_closes_seven_days_after_delivery(auth_client, delivered):
    order, item = delivered
    OrderEvent.objects.filter(order=order).update(created_at=timezone.now() - timedelta(days=8))

    res = _request(auth_client, order, [{"order_item": item.id, "quantity": 1}])

    assert res.status_code == 400
    assert "window" in str(res.data["order"])


def test_only_delivered_orders_of_your_own(auth_client, other_auth_client, delivered, user):
    order, item = delivered
    assert _request(other_auth_client, order, [{"order_item": item.id, "quantity": 1}]).status_code == 400

    pending = OrderFactory(user=user)
    pending_item = OrderItemFactory(order=pending, variant=ProductVariantFactory())
    res = _request(auth_client, pending, [{"order_item": pending_item.id, "quantity": 1}])
    assert res.status_code == 400 and "delivered" in str(res.data["order"])


def test_non_image_uploads_are_rejected(auth_client, delivered):
    order, item = delivered
    fake = SimpleUploadedFile("x.png", b"not an image", content_type="image/png")

    res = _request(auth_client, order, [{"order_item": item.id, "quantity": 1}], photos=[fake])

    assert res.status_code == 400 and "photos" in res.data


def test_staff_flow_restocks_and_refunds(auth_client, staff_client, delivered, mailoutbox, django_capture_on_commit_callbacks):
    order, item = delivered
    rid = _request(auth_client, order, [{"order_item": item.id, "quantity": 2}]).data["id"]
    url = f"/api/v1/dashboard/returns/{rid}/status/"

    with django_capture_on_commit_callbacks(execute=True):
        assert staff_client.post(url, {"status": "approved", "note": "Bring it Monday"}).status_code == 200
        assert staff_client.post(url, {"status": "received"}).status_code == 200
        res = staff_client.post(url, {"status": "refunded"})

    assert res.data["status"] == "refunded" and res.data["refund_amount"] == 100000
    item.variant.refresh_from_db()
    assert item.variant.stock_quantity == 5  # 3 + 2 returned
    order.refresh_from_db()
    assert order.payment_status == Order.PaymentStatus.REFUNDED
    assert "refunded" in order.events.values_list("status", flat=True)
    assert "Bring it Monday" in mailoutbox[0].body
    assert "UGX 100,000" in mailoutbox[-1].body


def test_staff_cannot_skip_steps_or_over_refund(auth_client, staff_client, delivered):
    order, item = delivered
    rid = _request(auth_client, order, [{"order_item": item.id, "quantity": 1}]).data["id"]
    url = f"/api/v1/dashboard/returns/{rid}/status/"

    assert staff_client.post(url, {"status": "refunded"}).status_code == 400
    staff_client.post(url, {"status": "approved"})
    staff_client.post(url, {"status": "received"})
    assert staff_client.post(url, {"status": "refunded", "refund_amount": 999999}).status_code == 400

    res = staff_client.post(url, {"status": "refunded", "refund_amount": 30000})
    assert res.status_code == 200
    order.refresh_from_db()
    assert order.payment_status == Order.PaymentStatus.PAID  # partial refund


def test_rejected_returns_free_up_the_quantity(auth_client, staff_client, delivered):
    order, item = delivered
    rid = _request(auth_client, order, [{"order_item": item.id, "quantity": 2}]).data["id"]
    staff_client.post(f"/api/v1/dashboard/returns/{rid}/status/", {"status": "rejected"})

    assert _request(auth_client, order, [{"order_item": item.id, "quantity": 2}]).status_code == 201
    assert ReturnRequest.objects.count() == 2


def test_customers_cannot_use_staff_return_endpoints(auth_client, delivered):
    order, item = delivered
    rid = _request(auth_client, order, [{"order_item": item.id, "quantity": 1}]).data["id"]
    assert auth_client.get("/api/v1/dashboard/returns/").status_code == 403
    assert auth_client.post(f"/api/v1/dashboard/returns/{rid}/status/", {"status": "approved"}).status_code == 403

