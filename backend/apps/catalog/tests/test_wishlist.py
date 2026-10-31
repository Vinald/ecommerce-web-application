import pytest

from apps.catalog.models import WishlistItem
from apps.core.factories import ProductFactory

pytestmark = pytest.mark.django_db
URL = "/api/v1/catalog/wishlist/"


def test_requires_sign_in(api_client):
    assert api_client.get(URL).status_code == 401


def test_save_list_and_remove(auth_client, user):
    product = ProductFactory(name="Saved thing")

    assert auth_client.post(URL, {"product": str(product.id)}, format="json").status_code == 201
    assert auth_client.post(URL, {"product": str(product.id)}, format="json").status_code == 200  # idempotent
    assert [p["name"] for p in auth_client.get(URL).data] == ["Saved thing"]
    assert auth_client.get(f"{URL}ids/").data == [product.id]

    assert auth_client.delete(f"{URL}{product.id}/").status_code == 204
    assert auth_client.get(URL).data == []


def test_wishlists_are_private(auth_client, other_user):
    WishlistItem.objects.create(user=other_user, product=ProductFactory())

    assert auth_client.get(URL).data == []


def test_inactive_products_are_hidden_and_cannot_be_saved(auth_client, user):
    hidden = ProductFactory(is_active=False)
    WishlistItem.objects.create(user=user, product=hidden)

    assert auth_client.get(URL).data == []
    assert auth_client.post(URL, {"product": str(ProductFactory(is_active=False).id)}, format="json").status_code == 404
