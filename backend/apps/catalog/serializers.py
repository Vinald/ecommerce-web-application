from rest_framework import serializers

from .models import Brand, Category, Product, ProductImage, ProductVariant, Review


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ["id", "name", "slug", "parent", "image", "position"]


class BrandSerializer(serializers.ModelSerializer):
    class Meta:
        model = Brand
        fields = ["id", "name", "slug"]


class ProductImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductImage
        fields = ["id", "image", "alt_text", "position"]


class ProductVariantSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductVariant
        fields = ["id", "sku", "attributes", "price_override_cents", "stock_quantity"]


class ProductSerializer(serializers.ModelSerializer):
    images = ProductImageSerializer(many=True, read_only=True)
    variants = ProductVariantSerializer(many=True, read_only=True)
    category = CategorySerializer(read_only=True)
    brand = BrandSerializer(read_only=True)
    flash_sale = serializers.SerializerMethodField()

    class Meta:
        model = Product
        fields = [
            "id", "name", "slug", "description", "price", "compare_at_price", "currency",
            "is_active", "is_featured", "category", "brand", "images", "variants", "rating_avg", "rating_count",
            "flash_sale", "created_at",
        ]

    def _live_sale(self, product):
        # Prefetched by ProductViewSet (to_attr="live_flash_sales"); other callers fall back to a query.
        sales = getattr(product, "live_flash_sales", None)
        if sales is None:
            from apps.promotions.models import FlashSale

            sales = list(FlashSale.objects.live().filter(product=product)[:1])
        return sales[0] if sales else None

    def get_flash_sale(self, product):
        sale = self._live_sale(product)
        if not sale:
            return None
        return {"price": sale.sale_price, "ends_at": sale.ends_at, "quantity": sale.quantity, "sold": sale.sold}

    def to_representation(self, product):
        data = super().to_representation(product)
        # During a flash sale, the sale price is the price, and the normal price shows struck through.
        if data["flash_sale"]:
            data["compare_at_price"] = max(product.price, product.compare_at_price or 0)
            data["price"] = data["flash_sale"]["price"]
        return data


class ReviewSerializer(serializers.ModelSerializer):
    author = serializers.SerializerMethodField()
    is_mine = serializers.SerializerMethodField()
    rating = serializers.IntegerField(min_value=1, max_value=5)

    class Meta:
        model = Review
        fields = ["id", "rating", "title", "body", "verified_purchase", "author", "is_mine", "created_at"]
        read_only_fields = ["id", "verified_purchase", "author", "is_mine", "created_at"]

    def get_author(self, review):
        # First name and last initial only: reviews are public.
        first, last = review.user.first_name.strip(), review.user.last_name.strip()
        return f"{first} {last[:1]}.".strip() if first else "Verified customer"

    def get_is_mine(self, review):
        request = self.context.get("request")
        return bool(request and request.user.is_authenticated and review.user_id == request.user.id)
