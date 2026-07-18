from django.contrib import admin

from .models import Category, Product, ProductImage, ProductVariant


class ProductImageInline(admin.TabularInline):
    model = ProductImage
    extra = 1


class ProductVariantInline(admin.TabularInline):
    model = ProductVariant
    extra = 1


@admin.register(Product)
class ProductAdmin(admin.ModelAdmin):
    list_display = ["name", "category", "price_cents", "is_active"]
    list_filter = ["is_active", "category"]
    search_fields = ["name", "description"]
    inlines = [ProductImageInline, ProductVariantInline]


admin.site.register(Category)
