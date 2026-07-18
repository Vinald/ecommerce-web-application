from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import viewsets
from rest_framework.filters import SearchFilter

from .models import Category, Product
from .serializers import CategorySerializer, ProductSerializer


class CategoryViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer
    lookup_field = "slug"


class ProductViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Read path for the storefront. At real scale, swap the `list` queryset for
    an Elasticsearch query (see apps/catalog/search.py, added when ES is wired up)
    and keep this ORM version as the source-of-truth fallback / admin path.
    """

    queryset = Product.objects.filter(is_active=True).select_related("category").prefetch_related(
        "images", "variants"
    )
    serializer_class = ProductSerializer
    lookup_field = "slug"
    filter_backends = [DjangoFilterBackend, SearchFilter]
    filterset_fields = ["category__slug"]
    search_fields = ["name", "description"]
