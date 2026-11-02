from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from . import two_factor
from .models import Address, User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    ordering = ["email"]
    list_display = ["email", "username", "phone_number", "is_staff", "two_factor_enabled", "is_active"]
    list_filter = ["is_staff", "two_factor_enabled", "is_active"]
    search_fields = ["email", "username", "phone_number"]
    fieldsets = BaseUserAdmin.fieldsets + (
        ("Contact", {"fields": ("phone_number",)}),
        ("Two-step login", {"fields": ("two_factor_enabled",)}),
    )
    readonly_fields = ["two_factor_enabled"]
    actions = ["reset_two_factor"]

    @admin.action(description="Reset two-step login (for a lost phone)")
    def reset_two_factor(self, request, queryset):
        users = list(queryset.filter(two_factor_enabled=True))
        for user in users:
            two_factor.disable(user)
        self.message_user(request, f"Reset two-step login for {len(users)} account(s). They can set it up again from their account.")


@admin.register(Address)
class AddressAdmin(admin.ModelAdmin):
    list_display = ["user", "line1", "city", "country", "is_default"]
    list_filter = ["country", "is_default"]
    search_fields = ["user__email", "line1", "city"]
