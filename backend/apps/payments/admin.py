from django.contrib import admin

from .models import Payment


@admin.register(Payment)
class PaymentAdmin(admin.ModelAdmin):
    list_display = ["order", "provider", "status", "amount_cents", "created_at"]
    list_filter = ["provider", "status"]
    search_fields = ["order__id", "provider_reference"]
    readonly_fields = ["order", "provider", "provider_reference", "amount_cents"]
