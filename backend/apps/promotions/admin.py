from django.contrib import admin

from .models import FlashSale, Voucher, VoucherRedemption


class VoucherRedemptionInline(admin.TabularInline):
    model = VoucherRedemption
    extra = 0
    readonly_fields = ["order", "user", "amount", "created_at"]
    can_delete = False

    def has_add_permission(self, request, obj=None):
        return False


@admin.register(Voucher)
class VoucherAdmin(admin.ModelAdmin):
    list_display = ["code", "description", "kind", "value", "min_subtotal", "times_used", "usage_limit", "ends_at", "is_active"]
    list_filter = ["kind", "is_active"]
    search_fields = ["code", "description"]
    readonly_fields = ["times_used"]
    inlines = [VoucherRedemptionInline]


@admin.register(FlashSale)
class FlashSaleAdmin(admin.ModelAdmin):
    list_display = ["product", "sale_price", "starts_at", "ends_at", "sold", "quantity", "is_active"]
    list_filter = ["is_active"]
    search_fields = ["product__name"]
    autocomplete_fields = ["product"]
    readonly_fields = ["sold"]
