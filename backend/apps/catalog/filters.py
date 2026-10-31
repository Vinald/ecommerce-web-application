import django_filters
from django.db.models import F, Q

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
