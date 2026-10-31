from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import BrandViewSet, CategoryViewSet, ProductViewSet, ReviewViewSet, SearchSuggestionsView, WishlistViewSet

router = DefaultRouter()
router.register("categories", CategoryViewSet, basename="category")
router.register("brands", BrandViewSet, basename="brand")
router.register("products", ProductViewSet, basename="product")
router.register("reviews", ReviewViewSet, basename="review")
router.register("wishlist", WishlistViewSet, basename="wishlist")

urlpatterns = [path("suggest/", SearchSuggestionsView.as_view(), name="search-suggest")] + router.urls
