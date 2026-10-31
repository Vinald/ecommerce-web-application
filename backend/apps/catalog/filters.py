import django_filters

from .models import Product


class ProductFilter(django_filters.FilterSet):
    min_price = django_filters.NumberFilter(field_name="price", lookup_expr="gte")
    max_price = django_filters.NumberFilter(field_name="price", lookup_expr="lte")
    in_stock = django_filters.BooleanFilter(method="filter_in_stock")

    class Meta:
        model = Product
        fields = ["category__slug", "brand__slug", "is_featured", "min_price", "max_price", "in_stock"]

    def filter_in_stock(self, queryset, name, value):
        # A product is in stock if any variant is; ProductViewSet applies
        # .distinct() to collapse the per-variant join.
        if value:
            return queryset.filter(variants__stock_quantity__gt=0)
        return queryset.exclude(variants__stock_quantity__gt=0)
