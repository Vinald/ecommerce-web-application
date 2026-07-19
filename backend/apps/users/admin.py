from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import Address, User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    ordering = ["email"]
    list_display = ["email", "username", "phone_number", "is_staff", "is_active"]
    list_filter = ["is_staff", "is_active"]
    search_fields = ["email", "username", "phone_number"]
    fieldsets = BaseUserAdmin.fieldsets + (("Contact", {"fields": ("phone_number",)}),)


@admin.register(Address)
class AddressAdmin(admin.ModelAdmin):
    list_display = ["user", "line1", "city", "country", "is_default"]
    list_filter = ["country", "is_default"]
    search_fields = ["user__email", "line1", "city"]
