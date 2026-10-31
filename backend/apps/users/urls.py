from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import AddressViewSet, ChangePasswordView, DeleteAccountView, GoogleConnectionView, MeView

router = DefaultRouter()
router.register("addresses", AddressViewSet, basename="address")

urlpatterns = [
    path("me/", MeView.as_view(), name="me"),
    path("me/password/", ChangePasswordView.as_view(), name="me-password"),
    path("me/delete/", DeleteAccountView.as_view(), name="me-delete"),
    path("me/google/", GoogleConnectionView.as_view(), name="me-google"),
] + router.urls
