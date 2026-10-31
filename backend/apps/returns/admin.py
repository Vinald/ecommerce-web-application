from django.contrib import admin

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
    list_display = ["order", "user", "reason", "status", "refund_amount", "created_at"]
    list_filter = ["status", "reason"]
    search_fields = ["order__id", "user__email"]
    readonly_fields = ["status", "refund_amount"]
    raw_id_fields = ["order", "user"]
    inlines = [ReturnItemInline, ReturnPhotoInline]
