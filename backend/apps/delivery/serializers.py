from rest_framework import serializers

from .models import DeliveryZone, PickupStation


class DeliveryZoneSerializer(serializers.ModelSerializer):
    class Meta:
        model = DeliveryZone
        fields = ["id", "name", "description", "fee", "eta_min_days", "eta_max_days"]


class PickupStationSerializer(serializers.ModelSerializer):
    class Meta:
        model = PickupStation
        fields = ["id", "name", "address", "city", "phone", "opening_hours", "fee"]
