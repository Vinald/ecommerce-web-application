from django.contrib import admin

from .models import DeliveryZone, PickupStation


@admin.register(DeliveryZone)
class DeliveryZoneAdmin(admin.ModelAdmin):
    list_display = ["name", "fee", "eta_min_days", "eta_max_days", "position", "is_active"]
    list_editable = ["fee", "position", "is_active"]


@admin.register(PickupStation)
class PickupStationAdmin(admin.ModelAdmin):
    list_display = ["name", "city", "address", "fee", "opening_hours", "position", "is_active"]
    list_editable = ["fee", "position", "is_active"]
    list_filter = ["city", "is_active"]
