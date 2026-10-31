from django.conf import settings
from django.contrib import admin
from django.db.models import Sum
from django.utils.html import format_html

from apps.core.admin import badge, ugx

from .models import Brand, Category, Product, ProductImage, ProductVariant, Review


class ProductImageInline(admin.TabularInline):
    model = ProductImage
    extra = 1


class ProductVariantInline(admin.TabularInline):
    model = ProductVariant
    extra = 1
    fields = ["sku", "attributes", "price_override_cents", "stock_quantity"]


class LowStockFilter(admin.SimpleListFilter):
    title = "stock"
    parameter_name = "low_stock"

    def lookups(self, request, model_admin):
        return [("yes", f"Low ({settings.LOW_STOCK_THRESHOLD} or fewer)"), ("out", "Out of stock")]

    def queryset(self, request, queryset):
        field = "stock_quantity" if queryset.model is ProductVariant else "variants__stock_quantity"
        if self.value() == "yes":
            return queryset.filter(**{f"{field}__lte": settings.LOW_STOCK_THRESHOLD}).distinct()
        if self.value() == "out":
            return queryset.filter(**{field: 0}).distinct()
        return queryset


def _stock_badge(stock):
    if stock == 0:
        return badge("Out of stock", "red")
    if stock <= settings.LOW_STOCK_THRESHOLD:
        return badge(f"{stock} left", "amber")
    return badge(str(stock), "green")


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ["thumbnail", "name", "category", "brand", "price_ugx", "stock", "is_active", "is_featured"]
    list_display_links = ["thumbnail", "name"]
    list_editable = ["is_active", "is_featured"]
    list_select_related = ["category", "brand"]
    list_per_page = 50
    list_filter = ["is_active", "is_featured", LowStockFilter, "is_demo", "category", "brand"]
    search_fields = ["name", "description"]
    prepopulated_fields = {"slug": ("name",)}
    inlines = [ProductImageInline, ProductVariantInline]

    def get_queryset(self, request):
        return super().get_queryset(request).annotate(total_stock=Sum("variants__stock_quantity")).prefetch_related("images")

    @admin.display(description="")
    def thumbnail(self, product):
        image = next(iter(product.images.all()), None)
        if not image or not image.image:
            return ""
        return format_html('<img src="{}" alt="" style="width:40px;height:40px;object-fit:cover;border-radius:6px">', image.image.url)

    @admin.display(description="Price", ordering="price")
    def price_ugx(self, product):
        if product.compare_at_price and product.compare_at_price > product.price:
            return format_html("{} <s style='color:#94a3b8'>{}</s>", ugx(product.price), ugx(product.compare_at_price))
        return ugx(product.price)

    @admin.display(description="Stock", ordering="total_stock")
    def stock(self, product):
        return _stock_badge(product.total_stock or 0)


@admin.register(ProductVariant)
class ProductVariantAdmin(admin.ModelAdmin):
    """Stock list: find low or empty variants and restock them in place."""

    list_display = ["sku", "product", "options", "stock_badge", "stock_quantity"]
    list_editable = ["stock_quantity"]
    list_filter = [LowStockFilter, "product__category"]
    list_select_related = ["product"]
    search_fields = ["sku", "product__name"]
    autocomplete_fields = ["product"]
    ordering = ["stock_quantity", "product__name"]
    list_per_page = 100

    @admin.display(description="Options")
    def options(self, variant):
        return ", ".join(f"{v}" for v in (variant.attributes or {}).values())

    @admin.display(description="Status", ordering="stock_quantity")
    def stock_badge(self, variant):
        return _stock_badge(variant.stock_quantity)


@admin.register(Category)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ["name", "slug", "parent", "position"]
    list_editable = ["position"]
    list_filter = ["parent", "is_demo"]
    search_fields = ["name"]
    prepopulated_fields = {"slug": ("name",)}


@admin.register(Brand)
class BrandAdmin(admin.ModelAdmin):
    list_display = ["name", "slug"]
    search_fields = ["name"]
    prepopulated_fields = {"slug": ("name",)}


@admin.register(Review)
class ReviewAdmin(admin.ModelAdmin):
    list_display = ["product", "user", "rating", "title", "verified_purchase", "status", "created_at"]
    list_editable = ["status"]
    list_filter = ["status", "rating", "verified_purchase"]
    search_fields = ["product__name", "user__email", "title", "body"]
    readonly_fields = ["product", "user", "rating", "title", "body", "verified_purchase", "created_at"]

    def has_add_permission(self, request):
        return False
