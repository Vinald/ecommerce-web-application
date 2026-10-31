from django.db import transaction
from rest_framework import serializers

from apps.catalog.models import ProductVariant
from apps.delivery.models import DeliveryZone, PickupStation
from apps.delivery.serializers import DeliveryZoneSerializer, PickupStationSerializer

from .models import Order, OrderEvent, OrderItem
from .services import EVENT_PLACED, delivery_fee_for, price_and_reserve_items, record_event


class OrderItemSerializer(serializers.ModelSerializer):
    variant = serializers.PrimaryKeyRelatedField(queryset=ProductVariant.objects.all())
    product = serializers.SerializerMethodField()

    class Meta:
        model = OrderItem
        fields = ["id", "variant", "quantity", "unit_price", "product"]
        read_only_fields = ["id", "unit_price"]

    def get_product(self, item):
        """What the customer bought, for order pages (name, link, photo, chosen options)."""
        product = item.variant.product
        images = list(product.images.all())
        request = self.context.get("request")
        image = images[0].image.url if images else None
        if image and request:
            image = request.build_absolute_uri(image)
        return {"name": product.name, "slug": product.slug, "image": image, "attributes": item.variant.attributes}


class OrderEventSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderEvent
        fields = ["status", "note", "created_at"]


class OrderSerializer(serializers.ModelSerializer):
    items = OrderItemSerializer(many=True)
    events = OrderEventSerializer(many=True, read_only=True)
    delivery_zone = serializers.PrimaryKeyRelatedField(
        queryset=DeliveryZone.objects.filter(is_active=True), required=False, allow_null=True
    )
    pickup_station = serializers.PrimaryKeyRelatedField(
        queryset=PickupStation.objects.filter(is_active=True), required=False, allow_null=True
    )
    delivery_zone_detail = DeliveryZoneSerializer(source="delivery_zone", read_only=True)
    pickup_station_detail = PickupStationSerializer(source="pickup_station", read_only=True)
    shipping_address = serializers.JSONField(required=False)
    payment = serializers.SerializerMethodField()

    class Meta:
        model = Order
        fields = [
            "id", "status", "payment_status", "delivery_method", "delivery_zone", "pickup_station",
            "delivery_zone_detail", "pickup_station_detail", "contact_phone", "shipping_address",
            "subtotal_cents", "delivery_fee_cents", "total_cents", "currency", "items", "events", "payment", "created_at",
        ]
        read_only_fields = [
            "id", "status", "payment_status", "subtotal_cents", "delivery_fee_cents", "total_cents", "currency",
            "created_at",
        ]

    def validate_items(self, items):
        if not items:
            raise serializers.ValidationError("Order must contain at least one item.")
        return items

    def get_payment(self, order):
        from apps.payments.models import Payment

        payment = Payment.objects.filter(order=order).only("method", "status", "network", "failure_reason").first()
        if payment is None:
            return None
        summary = {
            "method": payment.method,
            "method_label": payment.get_method_display(),
            "status": payment.status,
            "network": payment.network,
            "failure_reason": payment.failure_reason,
            "instructions": None,
        }
        if payment.method == Payment.Method.BANK_TRANSFER and order.payment_status != Order.PaymentStatus.PAID:
            from apps.payments.providers.offline import BankTransfer

            summary["instructions"] = BankTransfer().instructions(order)
        return summary

    def validate(self, attrs):
        method = attrs.get("delivery_method", Order.DeliveryMethod.DELIVERY)
        if method == Order.DeliveryMethod.IN_STORE:
            raise serializers.ValidationError({"delivery_method": "In-store orders are created through the POS."})
        if method == Order.DeliveryMethod.PICKUP:
            if not attrs.get("pickup_station"):
                raise serializers.ValidationError({"pickup_station": "Choose a pickup station."})
            attrs["delivery_zone"] = None
            attrs.setdefault("shipping_address", {})
        else:
            if not attrs.get("shipping_address"):
                raise serializers.ValidationError({"shipping_address": "A delivery address is required."})
            # Without a zone there'd be no delivery fee; require one whenever the store has zones set up.
            if not attrs.get("delivery_zone") and DeliveryZone.objects.filter(is_active=True).exists():
                raise serializers.ValidationError({"delivery_zone": "Choose your delivery area."})
            attrs["pickup_station"] = None
        return attrs

    def create(self, validated_data):
        items_data = validated_data.pop("items")
        method = validated_data.get("delivery_method", Order.DeliveryMethod.DELIVERY)

        with transaction.atomic():
            subtotal, currency, priced_items = price_and_reserve_items(items_data)
            fee = delivery_fee_for(
                subtotal, method, validated_data.get("delivery_zone"), validated_data.get("pickup_station")
            )
            order = Order.objects.create(
                user=validated_data["user"],
                delivery_method=method,
                delivery_zone=validated_data.get("delivery_zone"),
                pickup_station=validated_data.get("pickup_station"),
                contact_phone=validated_data.get("contact_phone", ""),
                shipping_address=validated_data.get("shipping_address", {}),
                subtotal_cents=subtotal,
                delivery_fee_cents=fee,
                total_cents=subtotal + fee,
                currency=currency,
            )
            OrderItem.objects.bulk_create(
                OrderItem(order=order, variant=variant, quantity=quantity, unit_price=unit_price)
                for variant, quantity, unit_price in priced_items
            )
            record_event(order, EVENT_PLACED, by=validated_data["user"])
        return order


class OrderStatusUpdateSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=Order.Status.choices)
    note = serializers.CharField(required=False, allow_blank=True, max_length=255)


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
