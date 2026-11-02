from django.contrib.postgres.search import TrigramSimilarity, TrigramWordSimilarity
from django.db.models import Count, Q, Sum
from django.shortcuts import get_object_or_404
from django.utils.decorators import method_decorator
from django.views.decorators.cache import cache_page
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import mixins, permissions, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.pagination import PageNumberPagination
from rest_framework.filters import OrderingFilter
from rest_framework.response import Response
from rest_framework.views import APIView

from .filters import ProductFilter, ProductSearchFilter
from apps.core.throttling import FormRateThrottle

from .models import Brand, Category, Product, Review, WishlistItem
from .pagination import ProductCursorPagination, wants_cursor
from .reviews import has_received
from apps.promotions.selectors import live_flash_sales_prefetch

from .serializers import BrandSerializer, CategorySerializer, ProductSerializer, ReviewSerializer


class ReviewPagination(PageNumberPagination):
    page_size = 10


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
        "images", "variants", live_flash_sales_prefetch()
    )
    serializer_class = ProductSerializer
    lookup_field = "slug"
    filter_backends = [DjangoFilterBackend, ProductSearchFilter, OrderingFilter]
    filterset_class = ProductFilter
    ordering_fields = ["created_at", "price", "rating_avg", "rating_score"]

    @property
    def paginator(self):
        # ?page=N by default (counts, shareable links); cursor pages for infinite scroll.
        if not hasattr(self, "_paginator"):
            if self.action == "list" and wants_cursor(self.request):
                self._paginator = ProductCursorPagination()
            else:
                self._paginator = super().paginator
        return self._paginator

    def get_throttles(self):
        # Only writing a review is rate limited; reading reviews never is.
        if self.action == "reviews" and self.request.method == "POST":
            return [FormRateThrottle()]
        return super().get_throttles()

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


    @action(
        detail=True,
        methods=["get", "post"],
        permission_classes=[permissions.IsAuthenticatedOrReadOnly],
    )
    def reviews(self, request, slug=None):
        """
        GET: published reviews (paginated) plus a rating summary and whether the
        caller may review. POST: verified buyers (a delivered order containing
        the product) add their review.
        """
        product = get_object_or_404(Product, slug=slug, is_active=True)
        if request.method == "POST":
            if not has_received(request.user, product):
                raise PermissionDenied("Only customers who have received this product can review it.")
            if Review.objects.filter(product=product, user=request.user).exists():
                return Response({"detail": "You've already reviewed this product."}, status=status.HTTP_400_BAD_REQUEST)
            serializer = ReviewSerializer(data=request.data, context={"request": request})
            serializer.is_valid(raise_exception=True)
            serializer.save(product=product, user=request.user, verified_purchase=True)
            return Response(serializer.data, status=status.HTTP_201_CREATED)

        published = product.reviews.filter(status=Review.Status.PUBLISHED).select_related("user")
        breakdown = dict(published.values_list("rating").annotate(n=Count("id")).values_list("rating", "n"))
        mine = None
        if request.user.is_authenticated:
            own = product.reviews.filter(user=request.user).first()
            mine = ReviewSerializer(own, context={"request": request}).data if own else None
        paginator = ReviewPagination()
        page = paginator.paginate_queryset(published, request, view=self)
        response = paginator.get_paginated_response(ReviewSerializer(page, many=True, context={"request": request}).data)
        response.data["summary"] = {
            "average": float(product.rating_avg),
            "count": product.rating_count,
            "breakdown": {str(star): breakdown.get(star, 0) for star in range(5, 0, -1)},
            "can_review": mine is None and has_received(request.user, product),
            "my_review": mine,
        }
        return response


class ReviewViewSet(mixins.UpdateModelMixin, mixins.DestroyModelMixin, viewsets.GenericViewSet):
    """Customers edit or delete their own review."""

    serializer_class = ReviewSerializer
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ["patch", "delete"]

    def get_queryset(self):
        return Review.objects.filter(user=self.request.user)


class WishlistViewSet(viewsets.ViewSet):
    """
    The signed-in customer's saved items.
    GET wishlist/ -> saved products; GET wishlist/ids/ -> product ids (for heart icons);
    POST wishlist/ {"product": id} -> save; DELETE wishlist/{product_id}/ -> remove.
    """

    permission_classes = [permissions.IsAuthenticated]

    def list(self, request):
        items = (
            WishlistItem.objects.filter(user=request.user, product__is_active=True)
            .select_related("product__category", "product__brand")
            .prefetch_related("product__images", "product__variants")
        )
        return Response(ProductSerializer([i.product for i in items], many=True, context={"request": request}).data)

    @action(detail=False, methods=["get"])
    def ids(self, request):
        return Response(list(WishlistItem.objects.filter(user=request.user).values_list("product_id", flat=True)))

    def create(self, request):
        product = get_object_or_404(Product, pk=request.data.get("product"), is_active=True)
        _, created = WishlistItem.objects.get_or_create(user=request.user, product=product)
        return Response({"product": str(product.pk)}, status=status.HTTP_201_CREATED if created else status.HTTP_200_OK)

    def destroy(self, request, pk=None):
        WishlistItem.objects.filter(user=request.user, product_id=pk).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class SearchSuggestionsView(APIView):
    """GET catalog/suggest/?q= : a few matching categories and brands for the search box (typo tolerant)."""

    permission_classes = [permissions.AllowAny]
    limit = 4

    def get(self, request):
        term = request.query_params.get("q", "").strip()[:100]
        if len(term) < 2:
            return Response({"categories": [], "brands": []})

        def best(model):
            # Filter with word similarity (forgiving), rank by whole-name similarity
            # (so "samsng" puts Samsung ahead of Samsonite).
            return (
                model.objects.annotate(
                    word=TrigramWordSimilarity(term, "name"), relevance=TrigramSimilarity("name", term)
                )
                .filter(Q(name__icontains=term) | Q(word__gte=0.35))
                .order_by("-relevance", "name")[: self.limit]
            )

        return Response(
            {
                "categories": [{"name": c.name, "slug": c.slug} for c in best(Category)],
                "brands": [{"name": b.name, "slug": b.slug} for b in best(Brand)],
            }
        )
