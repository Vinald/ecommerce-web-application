from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import (
    AddressViewSet,
    ChangePasswordView,
    DeleteAccountView,
    GoogleConnectionView,
    MeView,
    RecoveryCodesView,
    TwoFactorDisableView,
    TwoFactorEnableView,
    TwoFactorSetupView,
    TwoFactorView,
)

router = DefaultRouter()
router.register("addresses", AddressViewSet, basename="address")

urlpatterns = [
    path("me/", MeView.as_view(), name="me"),
    path("me/password/", ChangePasswordView.as_view(), name="me-password"),
    path("me/delete/", DeleteAccountView.as_view(), name="me-delete"),
    path("me/google/", GoogleConnectionView.as_view(), name="me-google"),
    path("me/two-factor/", TwoFactorView.as_view(), name="me-two-factor"),
    path("me/two-factor/setup/", TwoFactorSetupView.as_view(), name="me-two-factor-setup"),
    path("me/two-factor/enable/", TwoFactorEnableView.as_view(), name="me-two-factor-enable"),
    path("me/two-factor/disable/", TwoFactorDisableView.as_view(), name="me-two-factor-disable"),
    path("me/two-factor/recovery-codes/", RecoveryCodesView.as_view(), name="me-two-factor-recovery-codes"),
] + router.urls
