"""Server copy of a signed-in customer's cart: GET to restore it, PUT to sync it."""

from rest_framework import permissions, serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from apps.catalog.models import ProductVariant

from .models import SavedCart

MAX_LINES = 50


class CartLineSerializer(serializers.Serializer):
    variant = serializers.UUIDField()
    quantity = serializers.IntegerField(min_value=1, max_value=99)


class CartSerializer(serializers.Serializer):
    items = CartLineSerializer(many=True, max_length=MAX_LINES)


def _lines(saved_items):
    """Saved lines with current product details, in the frontend CartItem shape.
    Variants that were deleted or whose product was hidden are dropped."""
    quantities = {str(i["variant"]): i["quantity"] for i in saved_items}
    variants = (
        ProductVariant.objects.filter(pk__in=quantities.keys(), product__is_active=True)
        .select_related("product__category")
        .prefetch_related("product__images")
    )
    by_id = {str(v.pk): v for v in variants}
    lines = []
    for variant_id, quantity in quantities.items():
        v = by_id.get(variant_id)
        if not v:
            continue
        image = next(iter(v.product.images.all()), None)
        lines.append({
            "variantId": variant_id,
            "productSlug": v.product.slug,
            "productName": v.product.name,
            "image": image.image.url if image and image.image else None,
            "categorySlug": v.product.category.slug if v.product.category else None,
            "unitPriceCents": v.price_override_cents or v.product.price,
            "currency": v.product.currency,
            "attributes": v.attributes or {},
            "quantity": quantity,
        })
    return lines


@api_view(["GET", "PUT"])
@permission_classes([permissions.IsAuthenticated])
def saved_cart(request):
    cart, _ = SavedCart.objects.get_or_create(user=request.user)
    if request.method == "PUT":
        data = CartSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        items = [{"variant": str(i["variant"]), "quantity": i["quantity"]} for i in data.validated_data["items"]]
        if items != cart.items:
            cart.items = items
            cart.save(update_fields=["items", "updated_at"])  # a changed cart can earn a new reminder
        return Response({"items": items})
    return Response({"items": _lines(cart.items)})
