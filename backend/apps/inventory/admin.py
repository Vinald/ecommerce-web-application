from django.contrib import admin

from .models import StockMovement, Warehouse


@admin.register(Warehouse)
class WarehouseAdmin(admin.ModelAdmin):
    list_display = ["name", "region"]
    search_fields = ["name", "region"]


@admin.register(StockMovement)
class StockMovementAdmin(admin.ModelAdmin):
    """Read-only audit trail — stock changes should go through ProductVariant.stock_quantity,
    not be entered here directly."""

    list_display = ["variant", "warehouse", "quantity_delta", "reason", "reference", "created_at"]
    list_filter = ["reason", "warehouse"]
    search_fields = ["variant__sku", "reference"]
    date_hierarchy = "created_at"

    def has_add_permission(self, request):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False
