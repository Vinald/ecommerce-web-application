from django.db import transaction
from rest_framework import serializers

from apps.catalog.models import ProductVariant

from .models import Order, OrderItem
from .services import price_and_reserve_items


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
            total_cents, currency, priced_items = price_and_reserve_items(items_data)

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


class PosSaleSerializer(serializers.Serializer):
    customer_email = serializers.EmailField(required=False, allow_blank=True)
    payment_method = serializers.ChoiceField(choices=["cash", "card"])
    items = OrderItemSerializer(many=True)

    def validate_items(self, items):
        if not items:
            raise serializers.ValidationError("Sale must contain at least one item.")
        return items


class SendReceiptSerializer(serializers.Serializer):
    email = serializers.EmailField()
