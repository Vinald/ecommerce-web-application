import uuid

import pytest

from apps.core.factories import OrderFactory, OrderItemFactory
from apps.inventory.models import StockMovement
from apps.inventory.tasks import decrement_stock

pytestmark = pytest.mark.django_db


def test_records_stock_movements_without_changing_stock():
    order = OrderFactory()
    item = OrderItemFactory(order=order, quantity=3, variant__stock_quantity=10)

    decrement_stock.run(str(order.id))

    item.variant.refresh_from_db()
    assert item.variant.stock_quantity == 10  # already deducted at checkout; never twice
    movement = StockMovement.objects.get(reference=str(order.id))
    assert movement.quantity_delta == -3
    assert movement.warehouse.name == "Main store"


def test_is_idempotent_when_retried():
    order = OrderFactory()
    OrderItemFactory(order=order)

    decrement_stock.run(str(order.id))
    decrement_stock.run(str(order.id))

    assert StockMovement.objects.filter(reference=str(order.id)).count() == 1


def test_missing_order_is_a_no_op():
    decrement_stock.run(str(uuid.uuid4()))  # e.g. demo data cleared before the task ran

    assert not StockMovement.objects.exists()
