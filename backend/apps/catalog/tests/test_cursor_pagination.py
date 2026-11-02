from urllib.parse import parse_qs, urlparse

import pytest

from apps.core.factories import ProductFactory

pytestmark = pytest.mark.django_db

URL = "/api/v1/catalog/products/"


def cursor_of(next_url):
    return parse_qs(urlparse(next_url).query)["cursor"][0] if next_url else None


def scroll(api_client, query):
    """Follow cursor pages to the end; returns (slugs in order, first page's count)."""
    res = api_client.get(f"{URL}?paginate=cursor&{query}")
    count, slugs = res.data["count"], [p["slug"] for p in res.data["results"]]
    while cursor := cursor_of(res.data["next"]):
        res = api_client.get(f"{URL}?{query}&cursor={cursor}")
        slugs += [p["slug"] for p in res.data["results"]]
    return slugs, count


def test_cursor_pages_cover_every_product_once_in_order(api_client):
    for i in range(30):
        ProductFactory(price=1000 * (i % 4))  # lots of equal prices

    slugs, count = scroll(api_client, "ordering=price")

    assert count == 30
    assert len(slugs) == len(set(slugs)) == 30
    prices = [p.price for p in sorted(ProductFactory._meta.model.objects.all(), key=lambda p: slugs.index(p.slug))]
    assert prices == sorted(prices)


def test_products_added_mid_scroll_dont_shift_the_list(api_client):
    for _ in range(30):
        ProductFactory()
    first = api_client.get(f"{URL}?paginate=cursor")
    seen = [p["slug"] for p in first.data["results"]]

    ProductFactory(slug="brand-new")  # newest first, so it lands before the cursor
    rest = api_client.get(f"{URL}?cursor={cursor_of(first.data['next'])}")
    later = [p["slug"] for p in rest.data["results"]]

    assert len(later) == 6 and not set(seen) & set(later) and "brand-new" not in later


def test_page_numbers_stay_the_default(api_client):
    ProductFactory()
    res = api_client.get(f"{URL}?page=1")
    assert res.data["count"] == 1 and "cursor" not in (res.data["next"] or "")


def test_relevance_search_stays_on_page_numbers(api_client):
    ProductFactory(name="Samsung Galaxy")
    res = api_client.get(f"{URL}?paginate=cursor&search=samsung")
    assert res.status_code == 200 and res.data["count"] == 1
    sorted_search = api_client.get(f"{URL}?paginate=cursor&search=samsung&ordering=price")
    assert sorted_search.status_code == 200 and sorted_search.data["results"][0]["name"] == "Samsung Galaxy"
