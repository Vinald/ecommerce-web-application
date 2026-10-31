from django.conf import settings
from rest_framework import permissions
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import DeliveryZone, PickupStation
from .serializers import DeliveryZoneSerializer, PickupStationSerializer


class DeliveryOptionsView(APIView):
    """Everything checkout needs to offer delivery: active zones, pickup stations, and the free-delivery threshold."""

    permission_classes = [permissions.AllowAny]

    def get(self, request):
        return Response(
            {
                "zones": DeliveryZoneSerializer(DeliveryZone.objects.filter(is_active=True), many=True).data,
                "pickup_stations": PickupStationSerializer(PickupStation.objects.filter(is_active=True), many=True).data,
                "free_delivery_threshold": settings.FREE_DELIVERY_THRESHOLD,
            }
        )
