from rest_framework import permissions

from apps.users.two_factor import is_verified, staff_access


class IsStaff(permissions.BasePermission):
    """
    Staff only, and (when STAFF_REQUIRE_TWO_FACTOR is on) signed in with two-step
    login. The 403's `code` tells the dashboard which screen to show.
    """

    MESSAGES = {
        "setup_two_factor": "Set up two-step login in your account settings to use staff tools.",
        "sign_in_again": "Sign in again with your two-step login code to use staff tools.",
    }

    def has_permission(self, request, view):
        access = staff_access(request.user, is_verified(request))
        if access in self.MESSAGES:
            self.message, self.code = self.MESSAGES[access], access
        return access == "granted"
