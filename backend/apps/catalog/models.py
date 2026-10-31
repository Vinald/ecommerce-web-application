from django.conf import settings
from django.contrib.postgres.indexes import GinIndex
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

from apps.core.models import TimeStampedModel


class Category(TimeStampedModel):
    name = models.CharField(max_length=120)
    slug = models.SlugField(unique=True)
    parent = models.ForeignKey("self", null=True, blank=True, on_delete=models.CASCADE, related_name="children")
    image = models.ImageField(upload_to="categories/", blank=True)
    # Lower numbers show first in the storefront's department nav and tiles.
    position = models.PositiveSmallIntegerField(default=0)
    # Rows created by `manage.py seed_demo`; `seed_demo --clear` removes only these.
    is_demo = models.BooleanField(default=False, db_index=True, editable=False)

    class Meta:
        verbose_name_plural = "categories"
        ordering = ["position", "name"]

    def __str__(self):
        return self.name


class Brand(TimeStampedModel):
    name = models.CharField(max_length=120)
    slug = models.SlugField(unique=True)
    # Rows created by `manage.py seed_demo`; `seed_demo --clear` removes only these.
    is_demo = models.BooleanField(default=False, db_index=True, editable=False)

    def __str__(self):
        return self.name


class Product(TimeStampedModel):
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="products")
    brand = models.ForeignKey(Brand, on_delete=models.SET_NULL, null=True, blank=True, related_name="products")
    name = models.CharField(max_length=255)
    slug = models.SlugField(unique=True)
    description = models.TextField(blank=True)
    price = models.PositiveIntegerField()
    # Original price, shown struck through. Set it above `price` to mark a deal.
    compare_at_price = models.PositiveIntegerField(null=True, blank=True)
    currency = models.CharField(max_length=3, default="UGX")
    is_active = models.BooleanField(default=True)
    is_featured = models.BooleanField(default=False)
    # Denormalised from published reviews (see apps.catalog.reviews.refresh_rating) so listings can sort/filter cheaply.
    rating_avg = models.DecimalField(max_digits=3, decimal_places=2, default=0)
    rating_count = models.PositiveIntegerField(default=0)
    # Weighted rating for "Top rated" sorting: a few reviews can't outrank many (see reviews.rating_score).
    rating_score = models.DecimalField(max_digits=4, decimal_places=3, default=0, db_index=True)
    # Rows created by `manage.py seed_demo`; `seed_demo --clear` removes only these.
    is_demo = models.BooleanField(default=False, db_index=True, editable=False)

    class Meta:
        indexes = [
            models.Index(fields=["slug"]),
            models.Index(fields=["is_active"]),
            # Trigram index for typo-tolerant name search (see filters.ProductSearchFilter).
            GinIndex(fields=["name"], name="product_name_trgm", opclasses=["gin_trgm_ops"]),
        ]

    def __str__(self):
        return self.name


class ProductImage(TimeStampedModel):
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="images")
    image = models.ImageField(upload_to="products/")
    alt_text = models.CharField(max_length=255, blank=True)
    position = models.PositiveSmallIntegerField(default=0)


class ProductVariant(TimeStampedModel):
    """Size/color/etc. combination. This is what actually gets added to a cart."""

    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="variants")
    sku = models.CharField(max_length=64, unique=True)
    attributes = models.JSONField(default=dict, blank=True)  # e.g. {"size": "M", "color": "black"}
    price_override_cents = models.PositiveIntegerField(null=True, blank=True)
    stock_quantity = models.PositiveIntegerField(default=0)


class Review(TimeStampedModel):
    """A customer's rating and review of a product. One per customer per product."""

    class Status(models.TextChoices):
        PUBLISHED = "published", "Published"
        HIDDEN = "hidden", "Hidden"

    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="reviews")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="reviews")
    rating = models.PositiveSmallIntegerField(validators=[MinValueValidator(1), MaxValueValidator(5)])
    title = models.CharField(max_length=120, blank=True)
    body = models.TextField(max_length=2000, blank=True)
    verified_purchase = models.BooleanField(default=False)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.PUBLISHED)

    class Meta:
        ordering = ["-created_at"]
        constraints = [models.UniqueConstraint(fields=["product", "user"], name="one_review_per_customer_per_product")]
        indexes = [models.Index(fields=["product", "status"])]

    def __str__(self):
        return f"{self.rating}* {self.product} by {self.user}"

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        from .reviews import refresh_rating

        refresh_rating(self.product_id)

    def delete(self, *args, **kwargs):
        product_id = self.product_id
        result = super().delete(*args, **kwargs)
        from .reviews import refresh_rating

        refresh_rating(product_id)
        return result


class WishlistItem(TimeStampedModel):
    """A product a customer saved for later."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="wishlist")
    product = models.ForeignKey(Product, on_delete=models.CASCADE, related_name="wishlisted_by")

    class Meta:
        ordering = ["-created_at"]
        constraints = [models.UniqueConstraint(fields=["user", "product"], name="unique_wishlist_item")]
