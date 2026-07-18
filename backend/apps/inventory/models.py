from django.db import models

from apps.catalog.models import ProductVariant
from apps.core.models import TimeStampedModel


class Warehouse(TimeStampedModel):
    name = models.CharField(max_length=120)
    region = models.CharField(max_length=64)


class StockMovement(TimeStampedModel):
    """Audit trail for every stock change — never mutate stock_quantity directly in a view."""

    class Reason(models.TextChoices):
        ORDER = "order", "Order placed"
        RESTOCK = "restock", "Restock"
        ADJUSTMENT = "adjustment", "Manual adjustment"

    variant = models.ForeignKey(ProductVariant, on_delete=models.CASCADE, related_name="movements")
    warehouse = models.ForeignKey(Warehouse, on_delete=models.PROTECT)
    quantity_delta = models.IntegerField()
    reason = models.CharField(max_length=20, choices=Reason.choices)
    reference = models.CharField(max_length=64, blank=True)  # e.g. order id
