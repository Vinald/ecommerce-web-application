import pytest
from django.core.management import CommandError, call_command

from apps.catalog.demo.curated import CURATED_PRODUCTS
from django.contrib.auth import get_user_model

from apps.catalog.models import Brand, Category, Product, ProductImage, ProductVariant, Review
from apps.core.factories import BrandFactory, CategoryFactory, OrderItemFactory, ProductFactory
from apps.orders.models import Order

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def debug_on(settings):
    # pytest-django forces DEBUG off; seed_demo refuses to run then (production guard).
    settings.DEBUG = True


@pytest.fixture(autouse=True)
def isolated_media(settings, tmp_path):
    # seed/clear write to and wipe media/demo/; never touch the developer's real media folder.
    settings.MEDIA_ROOT = tmp_path


def seed(*args):
    call_command("seed_demo", "--no-images", *args)


def test_seeds_curated_plus_generated_products_all_flagged_demo():
    seed("--products", "40")

    assert Product.objects.count() == len(CURATED_PRODUCTS) + 40
    assert not Product.objects.filter(is_demo=False).exists()
    assert not Category.objects.filter(is_demo=False).exists()
    skus = list(ProductVariant.objects.values_list("sku", flat=True))
    assert len(skus) == len(set(skus))
    assert Order.objects.filter(user__email="demo.customer@example.com").exists()


def test_reseeding_is_repeatable():
    seed("--products", "25")
    first = sorted(Product.objects.values_list("slug", flat=True))
    seed("--products", "25")

    assert sorted(Product.objects.values_list("slug", flat=True)) == first


def test_clear_removes_only_demo_data():
    real_category = CategoryFactory(slug="my-real-category")
    real_brand = BrandFactory(slug="my-real-brand")
    real_product = ProductFactory(slug="my-real-product", category=real_category, brand=real_brand)
    seed("--products", "10")

    assert Review.objects.exists()

    seed("--clear")

    assert not Review.objects.exists()
    assert not get_user_model().objects.filter(email__startswith="demo.reviewer").exists()
    assert list(Product.objects.all()) == [real_product]
    assert list(Category.objects.all()) == [real_category]
    assert list(Brand.objects.all()) == [real_brand]
    assert not Order.objects.filter(user__email="demo.customer@example.com").exists()


def test_seed_skips_curated_product_whose_slug_belongs_to_a_real_product():
    taken = CURATED_PRODUCTS[0]["slug"]
    real = ProductFactory(slug=taken, name="My real product")

    seed()

    real.refresh_from_db()
    assert real.name == "My real product"
    assert real.is_demo is False
    assert Product.objects.filter(slug=taken).count() == 1


def test_demo_product_in_a_real_order_is_hidden_not_deleted():
    seed()
    demo_variant = ProductVariant.objects.filter(product__is_demo=True).first()
    OrderItemFactory(variant=demo_variant)  # a real customer's order

    seed("--clear")

    product = Product.objects.get(pk=demo_variant.product_id)
    assert product.is_active is False


def test_refuses_when_debug_is_off_unless_forced(settings):
    settings.DEBUG = False

    with pytest.raises(CommandError, match="--force"):
        seed()
    seed("--force")
    assert Product.objects.exists()


def test_photos_are_stored_once_and_shared(tmp_path):
    call_command("seed_demo", "--products", "60")

    stored = {image.image.name for image in ProductImage.objects.all()}
    assert ProductImage.objects.count() > len(stored)  # rows share files
    assert all(name.startswith("demo/") for name in stored)

    call_command("seed_demo", "--clear")
    assert not (tmp_path / "demo").exists() or not any((tmp_path / "demo").iterdir())

