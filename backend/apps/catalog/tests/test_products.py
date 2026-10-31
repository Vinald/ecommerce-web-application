import pytest

from apps.core.factories import (
    BrandFactory,
    CategoryFactory,
    OrderItemFactory,
    ProductFactory,
    ProductVariantFactory,
)

pytestmark = pytest.mark.django_db


def test_product_list_excludes_inactive_products(api_client):
    ProductFactory(name="Active", is_active=True)
    ProductFactory(name="Hidden", is_active=False)

    res = api_client.get("/api/v1/catalog/products/")

    names = [p["name"] for p in res.data["results"]]
    assert "Active" in names
    assert "Hidden" not in names


def test_filter_by_category_slug(api_client):
    boards = CategoryFactory(slug="boards")
    sensors = CategoryFactory(slug="sensors")
    ProductFactory(name="Board Product", category=boards)
    ProductFactory(name="Sensor Product", category=sensors)

    res = api_client.get("/api/v1/catalog/products/?category__slug=boards")

    names = [p["name"] for p in res.data["results"]]
    assert names == ["Board Product"]


def test_department_filter_includes_subcategories(api_client):
    electronics = CategoryFactory(slug="electronics")
    boards = CategoryFactory(slug="boards", parent=electronics)
    fashion = CategoryFactory(slug="fashion")
    ProductFactory(name="TV", category=electronics)
    ProductFactory(name="Board", category=boards)
    ProductFactory(name="Shirt", category=fashion)

    res = api_client.get("/api/v1/catalog/products/?category=electronics")

    names = sorted(p["name"] for p in res.data["results"])
    assert names == ["Board", "TV"]


def test_on_sale_filter(api_client):
    ProductFactory(name="Deal", price=8000, compare_at_price=10000)
    ProductFactory(name="Full Price", price=8000, compare_at_price=None)
    ProductFactory(name="Bad Compare", price=8000, compare_at_price=8000)

    res = api_client.get("/api/v1/catalog/products/?on_sale=true")

    names = [p["name"] for p in res.data["results"]]
    assert names == ["Deal"]


def test_filter_by_brand_slug(api_client):
    acme = BrandFactory(slug="acme")
    ProductFactory(name="Acme Product", brand=acme)
    ProductFactory(name="Unbranded Product", brand=None)

    res = api_client.get("/api/v1/catalog/products/?brand__slug=acme")

    names = [p["name"] for p in res.data["results"]]
    assert names == ["Acme Product"]


def test_search_by_name(api_client):
    ProductFactory(name="Raspberry Pi 4", description="")
    ProductFactory(name="Arduino Uno", description="")

    res = api_client.get("/api/v1/catalog/products/?search=raspberry")

    names = [p["name"] for p in res.data["results"]]
    assert names == ["Raspberry Pi 4"]


def test_is_featured_filter(api_client):
    ProductFactory(name="Featured", is_featured=True)
    ProductFactory(name="Regular", is_featured=False)

    res = api_client.get("/api/v1/catalog/products/?is_featured=true")

    names = [p["name"] for p in res.data["results"]]
    assert names == ["Featured"]


def test_in_stock_filter(api_client):
    in_stock = ProductFactory(name="In Stock")
    ProductVariantFactory(product=in_stock, stock_quantity=0)
    ProductVariantFactory(product=in_stock, stock_quantity=3)
    sold_out = ProductFactory(name="Sold Out")
    ProductVariantFactory(product=sold_out, stock_quantity=0)

    res = api_client.get("/api/v1/catalog/products/?in_stock=true")

    names = [p["name"] for p in res.data["results"]]
    assert names == ["In Stock"]


def test_price_range_filter(api_client):
    ProductFactory(name="Cheap", price=5000)
    ProductFactory(name="Mid", price=25000)
    ProductFactory(name="Expensive", price=100000)

    res = api_client.get("/api/v1/catalog/products/?min_price=10000&max_price=50000")

    names = [p["name"] for p in res.data["results"]]
    assert names == ["Mid"]


def test_sort_by_price(api_client):
    ProductFactory(name="Cheap", price=5000)
    ProductFactory(name="Expensive", price=100000)

    res = api_client.get("/api/v1/catalog/products/?ordering=price")

    names = [p["name"] for p in res.data["results"]]
    assert names == ["Cheap", "Expensive"]


def test_product_detail_by_slug(api_client):
    product = ProductFactory(slug="my-product")

    res = api_client.get(f"/api/v1/catalog/products/{product.slug}/")

    assert res.status_code == 200
    assert res.data["slug"] == "my-product"


def test_best_sellers_ranks_by_total_units_sold(api_client):
    popular = ProductFactory(name="Popular")
    unpopular = ProductFactory(name="Unpopular")
    never_sold = ProductFactory(name="Never Sold")

    popular_variant = ProductVariantFactory(product=popular)
    unpopular_variant = ProductVariantFactory(product=unpopular)
    ProductVariantFactory(product=never_sold)

    OrderItemFactory(variant=popular_variant, quantity=10)
    OrderItemFactory(variant=unpopular_variant, quantity=1)

    res = api_client.get("/api/v1/catalog/products/best_sellers/")

    names = [p["name"] for p in res.data]
    assert names[0] == "Popular"
    assert "Never Sold" not in names
