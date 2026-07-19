from apps.catalog.models import ProductVariant
from rest_framework import serializers


def price_and_reserve_items(items_data):
    """Price each line item off the current variant/product data, and reserve
    stock for it. Shared by the online checkout and POS sale paths so both
    enforce the same stock/availability rules — must be called inside an
    atomic transaction by the caller.

    Returns (total_cents, currency, priced_items) where priced_items is a
    list of (variant, quantity, unit_price_cents) tuples.
    """
    total_cents = 0
    currency = "UGX"
    priced_items = []
    for item in items_data:
        # Lock the row so two concurrent orders can't both oversell the
        # last unit of stock. This is the actual enforcement point —
        # apps.inventory.tasks.decrement_stock currently fails (bad
        # warehouse FK) and its transaction rolls back, so it has no
        # effect on stock_quantity today. If that task is fixed later,
        # this decrement will need to move there to avoid double-counting.
        variant = ProductVariant.objects.select_for_update().get(pk=item["variant"].pk)
        quantity = item["quantity"]
        if not variant.product.is_active:
            raise serializers.ValidationError(f"{variant.product.name} is no longer available.")
        if variant.stock_quantity < quantity:
            raise serializers.ValidationError(
                f"Only {variant.stock_quantity} left in stock for {variant.product.name}."
            )
        variant.stock_quantity -= quantity
        variant.save(update_fields=["stock_quantity"])

        unit_price_cents = variant.price_override_cents or variant.product.price_cents
        currency = variant.product.currency
        total_cents += unit_price_cents * quantity
        priced_items.append((variant, quantity, unit_price_cents))

    return total_cents, currency, priced_items
