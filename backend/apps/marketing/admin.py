from django.contrib import admin

from .models import ContactMessage, NewsletterSubscriber


@admin.register(NewsletterSubscriber)
class NewsletterSubscriberAdmin(admin.ModelAdmin):
    list_display = ["email", "created_at"]
    search_fields = ["email"]
    readonly_fields = ["email"]

    def has_add_permission(self, request):
        return False


@admin.register(ContactMessage)
class ContactMessageAdmin(admin.ModelAdmin):
    list_display = ["name", "topic", "email", "phone", "order_reference", "created_at"]
    list_filter = ["topic"]
    search_fields = ["name", "email", "phone", "order_reference", "message"]
    readonly_fields = ["topic", "name", "email", "phone", "order_reference", "message"]
    date_hierarchy = "created_at"

    def has_add_permission(self, request):
        return False
