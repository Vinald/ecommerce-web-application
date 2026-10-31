from django.db.models import OuterRef, Subquery
from rest_framework import generics, permissions, serializers
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.response import Response

from apps.catalog.models import Product
from apps.catalog.serializers import ProductSerializer

from apps.core.throttling import AuthRateThrottle

from .models import FlashSale
from .selectors import live_flash_sales_prefetch
from .services import check_voucher


class CheckVoucherSerializer(serializers.Serializer):
    code = serializers.CharField(max_length=32)
    subtotal = serializers.IntegerField(min_value=0)


@api_view(["POST"])
@permission_classes([permissions.IsAuthenticated])
@throttle_classes([AuthRateThrottle])  # stop code guessing
def check_voucher_view(request):
    """Checkout preview: is this code valid for this subtotal, and how much would it take off?"""
    data = CheckVoucherSerializer(data=request.data)
    data.is_valid(raise_exception=True)
    voucher, discount = check_voucher(data.validated_data["code"], request.user, data.validated_data["subtotal"])
    return Response({"code": voucher.code, "description": voucher.description, "discount": discount})


class FlashSaleProductsView(generics.ListAPIView):
    """Products on a live flash sale, ending soonest first: the homepage rail."""

    serializer_class = ProductSerializer
    permission_classes = [permissions.AllowAny]

    def get_queryset(self):
        live = FlashSale.objects.live()
        return (
            Product.objects.filter(is_active=True, pk__in=live.values("product_id"))
            .annotate(sale_ends=Subquery(live.filter(product=OuterRef("pk")).values("ends_at")[:1]))
            .select_related("category", "brand")
            .prefetch_related("images", "variants", live_flash_sales_prefetch())
            .order_by("sale_ends", "pk")
        )
