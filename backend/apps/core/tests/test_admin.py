import pytest
from django.urls import reverse

from apps.core.factories import OrderFactory, ProductVariantFactory, UserFactory

pytestmark = pytest.mark.django_db


@pytest.fixture
def admin_client(client):
    client.force_login(UserFactory(is_staff=True, is_superuser=True, two_factor_enabled=True))
    session = client.session
    session["two_factor_verified"] = True
    session.save()
    return client


def test_admin_home_shows_branding_and_store_snapshot(admin_client, settings):
    ProductVariantFactory(stock_quantity=1)
    OrderFactory()

    html = admin_client.get(reverse("admin:index")).content.decode()

    assert "brand/logo-white.png" in html
    assert "Today at a glance" in html and "Pending confirmation" in html
    assert f"{settings.FRONTEND_URL}/dashboard" in html


@pytest.mark.parametrize(
    "name, query",
    [
        ("admin:orders_order_changelist", ""),
        ("admin:orders_order_changelist", "?status__in=pending,confirmed&payment_status__exact=unpaid"),
        ("admin:catalog_product_changelist", "?low_stock=yes"),
        ("admin:catalog_productvariant_changelist", "?low_stock=out"),
        ("admin:returns_returnrequest_changelist", "?status__in=requested,approved,received"),
    ],
)
def test_customised_list_pages_render(admin_client, name, query):
    OrderFactory()
    ProductVariantFactory(stock_quantity=0)

    res = admin_client.get(reverse(name) + query)

    assert res.status_code == 200
    assert "?e=1" not in res.get("Location", "")
