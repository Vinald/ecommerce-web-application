from django.contrib import admin

from apps.core.admin import badge, ugx

from .models import ReturnItem, ReturnPhoto, ReturnRequest


class ReturnItemInline(admin.TabularInline):
    model = ReturnItem
    extra = 0
    raw_id_fields = ["order_item"]


class ReturnPhotoInline(admin.TabularInline):
    model = ReturnPhoto
    extra = 0


@admin.register(ReturnRequest)
class ReturnRequestAdmin(admin.ModelAdmin):
    # Status changes go through the dashboard so stock, refunds and emails stay correct.
    list_display = ["order", "user", "reason", "status_badge", "refund", "created_at"]
    list_filter = ["status", "reason"]
    search_fields = ["order__id", "user__email"]
    readonly_fields = ["status", "refund_amount"]
    raw_id_fields = ["order", "user"]
    inlines = [ReturnItemInline, ReturnPhotoInline]

    @admin.display(description="Status", ordering="status")
    def status_badge(self, req):
        colour = {"requested": "amber", "approved": "blue", "received": "indigo", "refunded": "green"}.get(req.status, "grey")
        return badge(req.get_status_display(), colour)

    @admin.display(description="Refund", ordering="refund_amount")
    def refund(self, req):
        return ugx(req.refund_amount)
