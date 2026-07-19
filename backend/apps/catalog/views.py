from django.db.models import Sum
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.filters import OrderingFilter, SearchFilter
from rest_framework.response import Response

from .models import Brand, Category, Product
from .serializers import BrandSerializer, CategorySerializer, ProductSerializer


class CategoryViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer
    lookup_field = "slug"


class BrandViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Brand.objects.all()
    serializer_class = BrandSerializer
    lookup_field = "slug"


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
    filterset_fields = ["category__slug", "brand__slug", "is_featured"]
    search_fields = ["name", "description", "variants__sku"]
    ordering_fields = ["created_at", "price_cents"]

    def filter_queryset(self, queryset):
        # Searching across variants__sku joins to a to-many relation, which
        # can duplicate a product row per matching variant — collapse back
        # to distinct products.
        return super().filter_queryset(queryset).distinct()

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
