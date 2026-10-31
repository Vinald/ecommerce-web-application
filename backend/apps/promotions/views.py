from rest_framework import permissions, serializers
from rest_framework.decorators import api_view, permission_classes, throttle_classes
from rest_framework.response import Response

from apps.core.throttling import AuthRateThrottle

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
