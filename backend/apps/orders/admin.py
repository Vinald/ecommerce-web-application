from django.contrib import admin, messages
from rest_framework.exceptions import ValidationError

from apps.core.admin import badge, ugx

from .models import Order, OrderEvent, OrderItem
from .services import mark_paid, transition_order

STATUS_COLOURS = {
    "pending": "amber", "confirmed": "blue", "packed": "indigo", "out_for_delivery": "blue",
    "ready_for_pickup": "blue", "delivered": "green", "cancelled": "grey",
}


class OrderItemInline(admin.TabularInline):
    model = OrderItem
    extra = 0
    readonly_fields = ["variant", "quantity", "unit_price"]

    def has_add_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


class OrderEventInline(admin.TabularInline):
    model = OrderEvent
    extra = 0
    readonly_fields = ["status", "note", "created_by", "created_at"]
    can_delete = False

    def has_add_permission(self, request, obj=None):
        return False


def _transition_action(new_status, label):
    """Admin bulk action that moves each selected order through transition_order (keeps stock and timeline right)."""

    def action(modeladmin, request, queryset):
        moved, skipped = 0, []
        for order in queryset:
            try:
                transition_order(order, new_status, by=request.user, note="Updated in admin")
                moved += 1
            except ValidationError as exc:
                skipped.append(f"{str(order.id)[:8]}: {exc.detail[0]}")
        if moved:
            modeladmin.message_user(request, f"{moved} order(s) marked {label.lower()}.", messages.SUCCESS)
        for reason in skipped:
            modeladmin.message_user(request, reason, messages.WARNING)

    action.__name__ = f"mark_{new_status}"
    action.short_description = f"Mark selected as: {label}"
    return action


@admin.action(description="Mark selected as: Paid")
def mark_selected_paid(modeladmin, request, queryset):
    count = 0
    for order in queryset.exclude(payment_status=Order.PaymentStatus.PAID):
        mark_paid(order, by=request.user, note="Marked paid in admin")
        count += 1
    modeladmin.message_user(request, f"{count} order(s) marked paid.", messages.SUCCESS)


@admin.register(Order)
class OrderAdmin(admin.ModelAdmin):
    list_display = ["order_number", "user", "status_badge", "payment_badge", "delivery_method", "channel", "total", "created_at"]
    list_display_links = ["order_number"]
    list_filter = ["status", "payment_status", "delivery_method", "channel"]
    search_fields = ["id", "user__email", "contact_phone"]
    date_hierarchy = "created_at"
    list_select_related = ["user"]
    # Status changes go through the actions below so stock and the timeline stay correct.
    readonly_fields = [
        "status", "payment_status", "subtotal_cents", "delivery_fee_cents", "total_cents", "currency", "created_at",
    ]
    inlines = [OrderItemInline, OrderEventInline]
    list_per_page = 50

    @admin.display(description="Order", ordering="id")
    def order_number(self, order):
        return f"#{str(order.id)[:8]}"

    @admin.display(description="Status", ordering="status")
    def status_badge(self, order):
        return badge(order.get_status_display(), STATUS_COLOURS.get(order.status, "grey"))

    @admin.display(description="Payment", ordering="payment_status")
    def payment_badge(self, order):
        colour = {"paid": "green", "unpaid": "amber", "refunded": "grey"}.get(order.payment_status, "grey")
        return badge(order.get_payment_status_display(), colour)

    @admin.display(description="Total", ordering="total_cents")
    def total(self, order):
        return ugx(order.total_cents)

    actions = [
        _transition_action(Order.Status.CONFIRMED, "Confirmed"),
        _transition_action(Order.Status.PACKED, "Packed"),
        _transition_action(Order.Status.OUT_FOR_DELIVERY, "Out for delivery"),
        _transition_action(Order.Status.READY_FOR_PICKUP, "Ready for pickup"),
        _transition_action(Order.Status.DELIVERED, "Delivered"),
        _transition_action(Order.Status.CANCELLED, "Cancelled"),
        mark_selected_paid,
    ]
