from rest_framework.routers import DefaultRouter

from .views import AddressViewSet, MeView

router = DefaultRouter()
router.register("addresses", AddressViewSet, basename="address")
router.register("me", MeView, basename="me")

urlpatterns = router.urls
