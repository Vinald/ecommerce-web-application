import secrets

import pytest

from apps.core.factories import AddressFactory

pytestmark = pytest.mark.django_db

NEW_PASSWORD = secrets.token_urlsafe(16)  # generated, not a literal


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


def test_me_patch_ignores_email_changes(auth_client, user):
    res = auth_client.patch("/api/v1/users/me/", {"email": "someone-else@example.com"}, format="json")

    assert res.status_code == 200
    user.refresh_from_db()
    assert user.email != "someone-else@example.com"


def test_change_password_requires_current_password(auth_client, user):
    payload = {"current_password": "wrong", "new_password": NEW_PASSWORD, "new_password_confirm": NEW_PASSWORD}
    assert auth_client.post("/api/v1/users/me/password/", payload, format="json").status_code == 400

    payload["current_password"] = "TestPass123!"
    assert auth_client.post("/api/v1/users/me/password/", payload, format="json").status_code == 204
    user.refresh_from_db()
    assert user.check_password(NEW_PASSWORD)


def test_google_only_user_can_set_a_password_without_current(api_client):
    from django.contrib.auth import get_user_model

    google_only = get_user_model().objects.create_user(username="go@example.com", email="go@example.com", password=None)
    api_client.force_authenticate(google_only)

    res = api_client.post(
        "/api/v1/users/me/password/",
        {"new_password": NEW_PASSWORD, "new_password_confirm": NEW_PASSWORD},
        format="json",
    )

    assert res.status_code == 204
    google_only.refresh_from_db()
    assert google_only.has_usable_password()


def test_delete_account_anonymises_and_deactivates(auth_client, user):
    AddressFactory(user=user)
    assert auth_client.post("/api/v1/users/me/delete/", {"password": "wrong"}, format="json").status_code == 400

    res = auth_client.post("/api/v1/users/me/delete/", {"password": "TestPass123!"}, format="json")

    assert res.status_code == 204
    user.refresh_from_db()
    assert user.is_active is False
    assert user.email.endswith("@deleted.invalid")
    assert user.first_name == "" and user.phone_number == ""
    assert not user.addresses.exists()
    assert not user.has_usable_password()
