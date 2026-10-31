import django_filters
from django.contrib.postgres.search import TrigramSimilarity, TrigramWordSimilarity
from django.db.models import F, Q
from django.db.models.functions import Greatest
from rest_framework.filters import BaseFilterBackend

from .models import Product


class ProductFilter(django_filters.FilterSet):
    min_price = django_filters.NumberFilter(field_name="price", lookup_expr="gte")
    max_price = django_filters.NumberFilter(field_name="price", lookup_expr="lte")
    in_stock = django_filters.BooleanFilter(method="filter_in_stock")
    # A department slug also matches products in its sub-categories.
    category = django_filters.CharFilter(method="filter_category")
    on_sale = django_filters.BooleanFilter(method="filter_on_sale")

    class Meta:
        model = Product
        fields = [
            "category", "category__slug", "brand__slug", "is_featured", "min_price", "max_price", "in_stock", "on_sale",
        ]

    def filter_category(self, queryset, name, value):
        return queryset.filter(Q(category__slug=value) | Q(category__parent__slug=value))

    def filter_on_sale(self, queryset, name, value):
        deal = Q(compare_at_price__gt=F("price"))
        return queryset.filter(deal) if value else queryset.exclude(deal)

    def filter_in_stock(self, queryset, name, value):
        # A product is in stock if any variant is; ProductViewSet applies
        # .distinct() to collapse the per-variant join.
        if value:
            return queryset.filter(variants__stock_quantity__gt=0)
        return queryset.exclude(variants__stock_quantity__gt=0)


class ProductSearchFilter(BaseFilterBackend):
    """
    ?search= that tolerates typos ("samsng", "iphon 13") using Postgres trigram
    similarity on product and brand names, plus plain substring matches on
    name, description, brand, category, and exact SKU. Results are ranked by
    similarity unless the client asks for another ordering.
    """

    search_param = "search"
    min_similarity = 0.3

    def filter_queryset(self, request, queryset, view):
        term = request.query_params.get(self.search_param, "").strip()[:100]
        if not term:
            return queryset
        contains = (
            Q(name__icontains=term)
            | Q(description__icontains=term)
            | Q(brand__name__icontains=term)
            | Q(category__name__icontains=term)
            | Q(variants__sku__iexact=term)
        )
        queryset = queryset.annotate(
            relevance=Greatest(TrigramWordSimilarity(term, "name"), TrigramWordSimilarity(term, "brand__name")),
            # Tie-breaker: products whose whole name is closest to the query come first ("Kettle" before "Kettle Descaler").
            closeness=TrigramSimilarity("name", term),
        ).filter(contains | Q(relevance__gte=self.min_similarity))
        if not request.query_params.get("ordering"):
            queryset = queryset.order_by("-relevance", "-closeness", "-rating_score")
        return queryset
