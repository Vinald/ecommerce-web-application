"""Two-step login for the Django admin: password first (Django's own form), then a code."""

from django.conf import settings
from django.contrib import admin, auth
from django.contrib.admin import AdminSite
from django.shortcuts import redirect
from django.template.response import TemplateResponse
from django.urls import reverse
from django.utils.http import url_has_allowed_host_and_scheme

from . import two_factor


def has_permission(request):
    return AdminSite.has_permission(admin.site, request) and two_factor.staff_access(
        request.user, two_factor.is_verified(request)
    ) == "granted"


def login(request, extra_context=None):
    user = request.user
    # Password accepted but no code yet: show the code step instead of the password form.
    if user.is_active and user.is_staff and not has_permission(request):
        return code_step(request)
    return AdminSite.login(admin.site, request, extra_context)


def code_step(request):
    user = request.user
    next_url = request.POST.get("next") or request.GET.get("next") or ""
    if not url_has_allowed_host_and_scheme(next_url, {request.get_host()}, request.is_secure()):
        next_url = ""
    error = None
    # Admin's own logout view only serves users who already have access, so sign out here.
    if request.method == "POST" and request.POST.get("action") == "sign-out":
        auth.logout(request)
        return redirect(reverse("admin:login"))
    if request.method == "POST" and user.two_factor_enabled:
        try:
            if two_factor.check_code(user, request.POST.get("code", "")):
                request.session.cycle_key()
                request.session[two_factor.SESSION_KEY] = True
                return redirect(next_url or reverse("admin:index"))
            error = "That code isn't right. Check your authenticator app and try again."
        except two_factor.TooManyAttempts:
            error = "Too many wrong codes. Wait 15 minutes and try again."
    context = {
        **admin.site.each_context(request),
        "title": "Two-step login",
        "next": next_url,
        "error": error,
        "setup_url": f"{settings.FRONTEND_URL}/account/two-step",
    }
    return TemplateResponse(request, "admin/two_factor.html", context)
