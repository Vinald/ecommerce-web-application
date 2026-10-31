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
    # Rows created by `manage.py seed_demo`; `seed_demo --clear` removes only these.
    is_demo = models.BooleanField(default=False, db_index=True, editable=False)

    class Meta:
        indexes = [models.Index(fields=["slug"]), models.Index(fields=["is_active"])]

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
