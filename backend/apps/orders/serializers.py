from django.db import transaction
from rest_framework import serializers

from apps.catalog.models import ProductVariant

from .models import Order, OrderItem


class OrderItemSerializer(serializers.ModelSerializer):
    variant = serializers.PrimaryKeyRelatedField(queryset=ProductVariant.objects.all())

    class Meta:
        model = OrderItem
        fields = ["id", "variant", "quantity", "unit_price_cents"]
        read_only_fields = ["id", "unit_price_cents"]


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True)

    class Meta:
        model = Order
        fields = ["id", "status", "total_cents", "currency", "shipping_address", "items", "created_at"]
        read_only_fields = ["id", "status", "total_cents", "currency", "created_at"]

    def validate_items(self, items):
        if not items:
            raise serializers.ValidationError("Order must contain at least one item.")
        return items

    def create(self, validated_data):
        items_data = validated_data.pop("items")

        with transaction.atomic():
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
                    raise serializers.ValidationError(
                        f"{variant.product.name} is no longer available."
                    )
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

            order = Order.objects.create(
                user=validated_data["user"],
                shipping_address=validated_data["shipping_address"],
                total_cents=total_cents,
                currency=currency,
            )
            OrderItem.objects.bulk_create(
                OrderItem(order=order, variant=variant, quantity=quantity, unit_price_cents=unit_price_cents)
                for variant, quantity, unit_price_cents in priced_items
            )
        return order
