from django.conf import settings
from django.contrib import admin
from django.utils.html import format_html

from apps.users import admin_login

admin.site.site_header = f"{settings.BUSINESS_SHORT_NAME} Admin"
admin.site.site_title = f"{settings.BUSINESS_SHORT_NAME} Admin"
admin.site.index_title = "Store management"
# "View site" opens the storefront, not the API host.
admin.site.site_url = settings.FRONTEND_URL
# Staff sign in with a password and then a two-step login code (STAFF_REQUIRE_TWO_FACTOR).
admin.site.login = admin_login.login
admin.site.has_permission = admin_login.has_permission

# Colours for status badges in list pages: (background, text).
BADGE_COLOURS = {
    "green": ("#dcfce7", "#166534"),
    "amber": ("#fef3c7", "#92400e"),
    "blue": ("#dbeafe", "#1e40af"),
    "indigo": ("#e0e7ff", "#3730a3"),
    "grey": ("#f1f5f9", "#475569"),
    "red": ("#fee2e2", "#991b1b"),
}


def badge(label, colour="grey"):
    bg, fg = BADGE_COLOURS[colour]
    return format_html(
        '<span style="background:{};color:{};padding:2px 8px;border-radius:999px;font-weight:600;'
        'font-size:11px;white-space:nowrap">{}</span>',
        bg, fg, label,
    )


def ugx(amount):
    return "" if amount is None else f"UGX {amount:,}"
