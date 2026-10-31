import json

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from apps.orders.models import Order

from .models import ReturnItem, ReturnPhoto, ReturnRequest
from .services import returnable_quantities, returnable_until

MAX_PHOTOS = 3
MAX_PHOTO_BYTES = 5 * 1024 * 1024


class ReturnItemSerializer(serializers.ModelSerializer):
    order_item = serializers.IntegerField(source="order_item_id")
    product = serializers.CharField(source="order_item.variant.product.name", read_only=True)
    unit_price = serializers.IntegerField(source="order_item.unit_price", read_only=True)

    class Meta:
        model = ReturnItem
        fields = ["order_item", "product", "quantity", "unit_price"]


class ReturnRequestSerializer(serializers.ModelSerializer):
    """Customer view. Create with multipart: order, reason, details, items (JSON list), photos (up to 3 files)."""

    items = ReturnItemSerializer(many=True, read_only=True)
    photos = serializers.SerializerMethodField()
    order = serializers.PrimaryKeyRelatedField(queryset=Order.objects.all())
    reason_label = serializers.CharField(source="get_reason_display", read_only=True)
    status_label = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = ReturnRequest
        fields = [
            "id", "order", "reason", "reason_label", "details", "status", "status_label", "staff_note",
            "refund_amount", "items", "photos", "created_at", "updated_at",
        ]
        read_only_fields = ["status", "staff_note", "refund_amount"]

    def get_photos(self, req):
        request = self.context.get("request")
        urls = [p.image.url for p in req.photos.all()]
        return [request.build_absolute_uri(u) for u in urls] if request else urls

    def validate_order(self, order):
        if order.user_id != self.context["request"].user.id:
            raise serializers.ValidationError("Order not found.")  # don't reveal other customers' orders
        until = returnable_until(order)
        if until is None:
            raise serializers.ValidationError("Only delivered orders can be returned.")
        if timezone.now() > until:
            raise serializers.ValidationError("The 7-day return window for this order has closed.")
        return order

    def validate(self, attrs):
        request = self.context["request"]
        try:
            raw = request.data.get("items")
            items = json.loads(raw) if isinstance(raw, str) else raw
            lines = [(int(i["order_item"]), int(i["quantity"])) for i in items]
        except (TypeError, ValueError, KeyError, json.JSONDecodeError):
            raise serializers.ValidationError({"items": "Choose the items to return."})
        lines = [(item_id, qty) for item_id, qty in lines if qty > 0]
        if not lines:
            raise serializers.ValidationError({"items": "Choose at least one item to return."})
        available = returnable_quantities(attrs["order"])
        for item_id, qty in lines:
            if item_id not in available:
                raise serializers.ValidationError({"items": "That item isn't part of this order."})
            if qty > available[item_id]:
                raise serializers.ValidationError({"items": f"You can return at most {available[item_id]} of that item."})

        photos = request.FILES.getlist("photos")
        if len(photos) > MAX_PHOTOS:
            raise serializers.ValidationError({"photos": f"Add up to {MAX_PHOTOS} photos."})
        for photo in photos:
            if photo.size > MAX_PHOTO_BYTES:
                raise serializers.ValidationError({"photos": "Each photo must be under 5 MB."})
            try:
                serializers.ImageField().to_internal_value(photo)  # rejects files that aren't images
            except (serializers.ValidationError, DjangoValidationError):
                raise serializers.ValidationError({"photos": "Photos must be JPG, PNG or WebP images."})
        attrs["_lines"], attrs["_photos"] = lines, photos
        return attrs

    def create(self, validated_data):
        lines, photos = validated_data.pop("_lines"), validated_data.pop("_photos")
        with transaction.atomic():
            req = ReturnRequest.objects.create(user=self.context["request"].user, **validated_data)
            ReturnItem.objects.bulk_create(
                ReturnItem(request=req, order_item_id=item_id, quantity=qty) for item_id, qty in lines
            )
            for photo in photos:
                ReturnPhoto.objects.create(request=req, image=photo)
        from .tasks import send_return_update

        transaction.on_commit(lambda: send_return_update.delay(req.pk))
        return req


class StaffReturnSerializer(ReturnRequestSerializer):
    customer = serializers.SerializerMethodField()
    items_value = serializers.IntegerField(read_only=True)
    next_statuses = serializers.SerializerMethodField()

    class Meta(ReturnRequestSerializer.Meta):
        fields = [*ReturnRequestSerializer.Meta.fields, "customer", "items_value", "next_statuses"]

    def get_customer(self, req):
        return {"email": req.user.email, "name": f"{req.user.first_name} {req.user.last_name}".strip()}

    def get_next_statuses(self, req):
        from .services import TRANSITIONS

        return sorted(TRANSITIONS[req.status])


class ReturnStatusSerializer(serializers.Serializer):
    status = serializers.ChoiceField(choices=ReturnRequest.Status.choices)
    note = serializers.CharField(max_length=255, required=False, allow_blank=True)
    refund_amount = serializers.IntegerField(min_value=0, required=False)
