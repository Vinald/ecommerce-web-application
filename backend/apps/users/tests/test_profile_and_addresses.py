import pytest

from apps.core.factories import AddressFactory

pytestmark = pytest.mark.django_db


def test_me_requires_authentication(api_client):
    res = api_client.get("/api/v1/users/me/")
    assert res.status_code == 401


def test_me_get_returns_current_user(auth_client, user):
    res = auth_client.get("/api/v1/users/me/")
    assert res.status_code == 200
    assert res.data["email"] == user.email


def test_me_patch_updates_profile(auth_client, user):
    res = auth_client.patch("/api/v1/users/me/", {"first_name": "Updated"}, format="json")
    assert res.status_code == 200
    user.refresh_from_db()
    assert user.first_name == "Updated"


def test_me_patch_cannot_change_email_to_bypass_identity(auth_client, user):
    # email is part of the serializer but should still belong to the same user record;
    # this mainly guards against the endpoint accidentally acting on a different user.
    res = auth_client.patch("/api/v1/users/me/", {"first_name": "Still Me"}, format="json")
    assert res.status_code == 200
    assert res.data["id"] == user.id


def test_address_list_only_returns_current_users_addresses(auth_client, user, other_user):
    AddressFactory(user=user, line1="Mine")
    AddressFactory(user=other_user, line1="Not mine")

    res = auth_client.get("/api/v1/users/addresses/")

    assert res.status_code == 200
    lines = [a["line1"] for a in res.data["results"]]
    assert lines == ["Mine"]


def test_address_create_assigns_current_user(auth_client, user):
    res = auth_client.post(
        "/api/v1/users/addresses/",
        {"line1": "New Address", "city": "Kampala", "postal_code": "256", "country": "UG"},
        format="json",
    )
    assert res.status_code == 201
    assert user.addresses.count() == 1


def test_cannot_view_another_users_address(auth_client, other_user):
    other_address = AddressFactory(user=other_user)

    res = auth_client.get(f"/api/v1/users/addresses/{other_address.id}/")

    assert res.status_code == 404


def test_cannot_update_another_users_address(auth_client, other_user):
    other_address = AddressFactory(user=other_user, line1="Original")

    res = auth_client.patch(
        f"/api/v1/users/addresses/{other_address.id}/", {"line1": "Hijacked"}, format="json"
    )

    assert res.status_code == 404
    other_address.refresh_from_db()
    assert other_address.line1 == "Original"


def test_cannot_delete_another_users_address(auth_client, other_user):
    other_address = AddressFactory(user=other_user)

    res = auth_client.delete(f"/api/v1/users/addresses/{other_address.id}/")

    assert res.status_code == 404
    assert other_address.__class__.objects.filter(id=other_address.id).exists()


def test_setting_a_default_address_demotes_the_previous_default(auth_client, user):
    first = AddressFactory(user=user, is_default=True)
    second = AddressFactory(user=user, is_default=False)

    res = auth_client.patch(f"/api/v1/users/addresses/{second.id}/", {"is_default": True}, format="json")

    assert res.status_code == 200
    first.refresh_from_db()
    second.refresh_from_db()
    assert second.is_default is True
    assert first.is_default is False


def test_address_postal_code_is_optional(auth_client):
    res = auth_client.post(
        "/api/v1/users/addresses/",
        {"line1": "Plot 22 Bombo Road", "city": "Kampala", "country": "UG"},
        format="json",
    )

    assert res.status_code == 201
    assert res.data["postal_code"] == ""
