from django.db.models import Sum
from django.utils.decorators import method_decorator
from django.views.decorators.cache import cache_page
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.filters import OrderingFilter, SearchFilter
from rest_framework.response import Response

from .filters import ProductFilter
from .models import Brand, Category, Product
from .serializers import BrandSerializer, CategorySerializer, ProductSerializer


@method_decorator(cache_page(300), name="list")
class CategoryViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer
    lookup_field = "slug"


@method_decorator(cache_page(300), name="list")
class BrandViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Brand.objects.all()
    serializer_class = BrandSerializer
    lookup_field = "slug"


@method_decorator(cache_page(60), name="list")
@method_decorator(cache_page(300), name="retrieve")
class ProductViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Read path for the storefront. At real scale, swap the `list` queryset for
    an Elasticsearch query (see apps/catalog/search.py, added when ES is wired up)
    and keep this ORM version as the source-of-truth fallback / admin path.
    """

    queryset = Product.objects.filter(is_active=True).select_related("category", "brand").prefetch_related(
        "images", "variants"
    )
    serializer_class = ProductSerializer
    lookup_field = "slug"
    filter_backends = [DjangoFilterBackend, SearchFilter, OrderingFilter]
    filterset_class = ProductFilter
    search_fields = ["name", "description", "variants__sku"]
    ordering_fields = ["created_at", "price"]

    def filter_queryset(self, queryset):
        # Searching across variants__sku joins to a to-many relation, which
        # can duplicate a product row per matching variant, so collapse back
        # to distinct products.
        return super().filter_queryset(queryset).distinct()

    @method_decorator(cache_page(60))
    @action(detail=False, methods=["get"])
    def best_sellers(self, request):
        """Top products by total units sold across all orders."""
        queryset = (
            self.get_queryset()
            .annotate(total_sold=Sum("variants__orderitem__quantity"))
            .filter(total_sold__gt=0)
            .order_by("-total_sold")[:6]
        )
        serializer = self.get_serializer(queryset, many=True)
        return Response(serializer.data)
