from django.urls import path
from rest_framework.routers import DefaultRouter

from .cart import saved_cart
from .views import OrderViewSet

router = DefaultRouter()
router.register("", OrderViewSet, basename="order")

# Before the router, so "cart" isn't read as an order id.
urlpatterns = [path("cart/", saved_cart, name="saved-cart"), *router.urls]
