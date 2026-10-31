from unittest.mock import patch

import pytest

from apps.core.factories import OrderFactory
from apps.delivery.models import PickupStation
from apps.orders.models import Order
from apps.orders.services import transition_order
from apps.orders.tasks import order_sms_text, send_order_sms

pytestmark = pytest.mark.django_db


def test_out_for_delivery_reminds_cash_on_delivery_customers_to_have_money_ready():
    order = OrderFactory(total_cents=55000, payment_status=Order.PaymentStatus.UNPAID)

    text = order_sms_text(order, Order.Status.OUT_FOR_DELIVERY)

    assert "out for delivery" in text
    assert "UGX 55,000 ready" in text


def test_paid_orders_are_not_asked_to_pay_again():
    order = OrderFactory(payment_status=Order.PaymentStatus.PAID)

    assert "Please have" not in order_sms_text(order, Order.Status.OUT_FOR_DELIVERY)


def test_ready_for_pickup_names_the_station():
    station = PickupStation.objects.create(name="Ntinda Point", address="x", opening_hours="Mon-Sat 9-6")
    order = OrderFactory(delivery_method=Order.DeliveryMethod.PICKUP, pickup_station=station)

    text = order_sms_text(order, Order.Status.READY_FOR_PICKUP)

    assert "Ntinda Point" in text and "Mon-Sat 9-6" in text


@patch("apps.core.sms.send_sms")
def test_task_uses_the_order_phone_and_skips_in_store_sales(mock_send):
    order = OrderFactory(contact_phone="0772123456")
    pos = OrderFactory(contact_phone="0772123456", delivery_method=Order.DeliveryMethod.IN_STORE)

    send_order_sms.run(str(order.id), "placed")
    send_order_sms.run(str(pos.id), "placed")

    mock_send.assert_called_once()
    assert mock_send.call_args.args[0] == "0772123456"


def test_status_change_queues_sms_after_commit(django_capture_on_commit_callbacks):
    order = OrderFactory(status=Order.Status.PENDING)

    with patch("apps.orders.tasks.send_order_sms.delay") as mock_delay:
        with django_capture_on_commit_callbacks(execute=True):
            transition_order(order, Order.Status.CONFIRMED)

    mock_delay.assert_called_once_with(str(order.id), "confirmed")
