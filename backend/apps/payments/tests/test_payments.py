from unittest.mock import MagicMock, patch

import pytest

from apps.core.factories import OrderFactory, OrderItemFactory
from apps.orders.models import Order
from apps.payments.models import Payment
from apps.payments.providers.flutterwave import detect_network, normalize_ug_phone

pytestmark = pytest.mark.django_db

FW_REQUEST = "apps.payments.providers.flutterwave.requests.request"


@pytest.fixture(autouse=True)
def payment_settings(settings):
    settings.FLUTTERWAVE_SECRET_KEY = "FLWSECK_TEST-x"
    settings.FLUTTERWAVE_WEBHOOK_HASH = "my-secret-hash"
    settings.STRIPE_SECRET_KEY = ""
    settings.BANK_TRANSFER_DETAILS = {
        "bank_name": "Test Bank", "account_name": "Nald Store", "account_number": "0123", "branch": "", "swift_code": "",
    }


@pytest.fixture
def order(user):
    order = OrderFactory(user=user, total_cents=50000, subtotal_cents=50000, delivery_method=Order.DeliveryMethod.DELIVERY)
    OrderItemFactory(order=order)
    return order


def fw_response(body, status_code=200):
    response = MagicMock(status_code=status_code)
    response.json.return_value = body
    return response


def start(client, order, **data):
    return client.post("/api/v1/payments/start/", {"order_id": str(order.id), **data}, format="json")


def verified(order, payment, **overrides):
    data = {"id": 987, "tx_ref": payment.provider_reference, "status": "successful", "amount": order.total_cents, "currency": "UGX"}
    data.update(overrides)
    return fw_response({"status": "success", "data": data})


# ---- phone numbers ---------------------------------------------------------

@pytest.mark.parametrize("raw", ["0772 123 456", "+256772123456", "256-772-123456", "772123456"])
def test_normalizes_ugandan_numbers(raw):
    assert normalize_ug_phone(raw) == "256772123456"


def test_rejects_non_ugandan_mobile():
    with pytest.raises(Exception):
        normalize_ug_phone("0412 345678")


def test_detects_network():
    assert detect_network("256772123456") == "MTN"
    assert detect_network("256752123456") == "AIRTEL"


# ---- available methods -----------------------------------------------------

def test_methods_depend_on_delivery_method(auth_client, user, settings):
    delivery = OrderFactory(user=user, delivery_method=Order.DeliveryMethod.DELIVERY)
    pickup = OrderFactory(user=user, delivery_method=Order.DeliveryMethod.PICKUP)

    def methods(o):
        return [m["method"] for m in auth_client.get(f"/api/v1/payments/orders/{o.id}/methods/").data["methods"]]

    assert methods(delivery) == ["mobile_money", "cash_on_delivery", "bank_transfer"]
    assert methods(pickup) == ["mobile_money", "pay_at_pickup", "bank_transfer"]

    settings.FLUTTERWAVE_SECRET_KEY = ""
    assert "mobile_money" not in methods(delivery)


def test_cannot_use_a_method_for_the_wrong_delivery_type(auth_client, order):
    assert start(auth_client, order, method="pay_at_pickup").status_code == 400


def test_cannot_pay_for_someone_elses_order(auth_client, other_user):
    other = OrderFactory(user=other_user)
    assert start(auth_client, other, method="cash_on_delivery").status_code == 404


# ---- offline methods -------------------------------------------------------

def test_cash_on_delivery_leaves_order_unpaid_pending_confirmation(auth_client, order):
    res = start(auth_client, order, method="cash_on_delivery")

    assert res.status_code == 200
    order.refresh_from_db()
    assert order.payment_status == Order.PaymentStatus.UNPAID
    assert order.status == Order.Status.PENDING
    assert order.payment.method == Payment.Method.CASH_ON_DELIVERY


def test_bank_transfer_returns_account_details_and_reference(auth_client, order):
    res = start(auth_client, order, method="bank_transfer")

    assert res.data["bank_details"]["account_number"] == "0123"
    assert res.data["bank_details"]["reference"].startswith("ORDER-")
    assert res.data["bank_details"]["amount"] == 50000


# ---- mobile money ----------------------------------------------------------

@patch(FW_REQUEST)
def test_mobile_money_start_charges_flutterwave(mock_request, auth_client, order):
    mock_request.return_value = fw_response(
        {"status": "success", "meta": {"authorization": {"mode": "redirect", "redirect": "https://fw.example/pay"}}}
    )

    res = start(auth_client, order, method="mobile_money", phone_number="0772 123456")

    assert res.status_code == 200
    assert res.data["redirect_url"] == "https://fw.example/pay"
    body = mock_request.call_args.kwargs["json"]
    assert body["amount"] == 50000 and body["currency"] == "UGX"
    assert body["phone_number"] == "256772123456" and body["network"] == "MTN"
    payment = Payment.objects.get(order=order)
    assert payment.provider == "flutterwave" and payment.provider_reference == body["tx_ref"]


@patch(FW_REQUEST)
def test_mobile_money_start_failure_is_reported(mock_request, auth_client, order):
    mock_request.return_value = fw_response({"status": "error", "message": "Invalid phone"}, status_code=400)

    res = start(auth_client, order, method="mobile_money", phone_number="0772123456")

    assert res.status_code == 400
    assert Payment.objects.get(order=order).status == Payment.Status.FAILED


def _pending_mobile_payment(order):
    return Payment.objects.create(
        order=order, method=Payment.Method.MOBILE_MONEY, provider="flutterwave", provider_reference=f"{order.id}-abc",
        amount_cents=order.total_cents, network="MTN",
    )


@patch(FW_REQUEST)
def test_webhook_marks_paid_only_after_reverifying(mock_request, api_client, order):
    payment = _pending_mobile_payment(order)
    mock_request.return_value = verified(order, payment)
    body = {"event": "charge.completed", "data": {"tx_ref": payment.provider_reference, "status": "successful"}}

    res = api_client.post("/api/v1/payments/flutterwave/webhook/", body, format="json", HTTP_VERIF_HASH="my-secret-hash")

    assert res.status_code == 200
    assert mock_request.call_args.kwargs["params"] == {"tx_ref": payment.provider_reference}
    order.refresh_from_db()
    payment.refresh_from_db()
    assert order.payment_status == Order.PaymentStatus.PAID
    assert order.status == Order.Status.CONFIRMED
    assert payment.provider_transaction_id == "987"


@patch(FW_REQUEST)
def test_webhook_with_wrong_hash_is_rejected(mock_request, api_client, order):
    payment = _pending_mobile_payment(order)
    body = {"data": {"tx_ref": payment.provider_reference, "status": "successful"}}

    res = api_client.post("/api/v1/payments/flutterwave/webhook/", body, format="json", HTTP_VERIF_HASH="forged")

    assert res.status_code == 401
    mock_request.assert_not_called()
    order.refresh_from_db()
    assert order.payment_status == Order.PaymentStatus.UNPAID


@patch(FW_REQUEST)
def test_underpayment_is_not_accepted(mock_request, api_client, order):
    payment = _pending_mobile_payment(order)
    mock_request.return_value = verified(order, payment, amount=1000)
    body = {"data": {"tx_ref": payment.provider_reference}}

    api_client.post("/api/v1/payments/flutterwave/webhook/", body, format="json", HTTP_VERIF_HASH="my-secret-hash")

    order.refresh_from_db()
    payment.refresh_from_db()
    assert order.payment_status == Order.PaymentStatus.UNPAID
    assert payment.status == Payment.Status.FAILED


@patch(FW_REQUEST)
def test_wrong_currency_is_not_accepted(mock_request, api_client, order):
    payment = _pending_mobile_payment(order)
    mock_request.return_value = verified(order, payment, currency="KES")

    api_client.post(
        "/api/v1/payments/flutterwave/webhook/", {"data": {"tx_ref": payment.provider_reference}}, format="json",
        HTTP_VERIF_HASH="my-secret-hash",
    )

    order.refresh_from_db()
    assert order.payment_status == Order.PaymentStatus.UNPAID


@patch(FW_REQUEST)
def test_status_poll_completes_payment_when_webhook_missed(mock_request, auth_client, order):
    payment = _pending_mobile_payment(order)
    mock_request.return_value = verified(order, payment)

    res = auth_client.get(f"/api/v1/payments/orders/{order.id}/status/")

    assert res.data["payment_status"] == "paid"
    assert res.data["payment"]["status"] == "succeeded"


@patch(FW_REQUEST)
def test_payment_is_completed_once(mock_request, api_client, auth_client, order):
    payment = _pending_mobile_payment(order)
    mock_request.return_value = verified(order, payment)
    body = {"data": {"tx_ref": payment.provider_reference}}

    for _ in range(2):
        api_client.post("/api/v1/payments/flutterwave/webhook/", body, format="json", HTTP_VERIF_HASH="my-secret-hash")
    auth_client.get(f"/api/v1/payments/orders/{order.id}/status/")

    assert list(order.events.values_list("status", flat=True)).count("paid") == 1


def test_cannot_start_payment_for_paid_order(auth_client, order):
    order.payment_status = Order.PaymentStatus.PAID
    order.save()

    assert start(auth_client, order, method="cash_on_delivery").status_code == 400


def test_payment_options_before_an_order_exists(api_client):
    delivery = api_client.get("/api/v1/payments/options/?delivery_method=delivery").data["methods"]
    pickup = api_client.get("/api/v1/payments/options/?delivery_method=pickup").data["methods"]

    assert [m["method"] for m in delivery] == ["mobile_money", "cash_on_delivery", "bank_transfer"]
    assert [m["method"] for m in pickup] == ["mobile_money", "pay_at_pickup", "bank_transfer"]
    assert api_client.get("/api/v1/payments/options/?delivery_method=in_store").status_code == 400


def test_bank_transfer_instructions_are_on_the_order_until_paid(auth_client, order):
    start(auth_client, order, method="bank_transfer")

    payment = auth_client.get(f"/api/v1/orders/{order.id}/").data["payment"]
    assert payment["instructions"]["account_number"] == "0123"
    assert payment["instructions"]["reference"].startswith("ORDER-")

    order.payment_status = Order.PaymentStatus.PAID
    order.save()
    assert auth_client.get(f"/api/v1/orders/{order.id}/").data["payment"]["instructions"] is None
