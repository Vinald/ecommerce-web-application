from unittest.mock import patch

import pytest
from django.contrib.auth import get_user_model

User = get_user_model()

pytestmark = pytest.mark.django_db


def _payload(**overrides):
    payload = {
        "sub": "google-sub-123",
        "email": "googleuser@example.com",
        "email_verified": True,
        "given_name": "Goog",
        "family_name": "User",
    }
    payload.update(overrides)
    return payload


@patch("apps.users.views.google_id_token.verify_oauth2_token")
def test_google_auth_creates_new_user_with_unusable_password(mock_verify, api_client):
    mock_verify.return_value = _payload()

    res = api_client.post("/api/v1/auth/google/", {"id_token": "fake-token"}, format="json")

    assert res.status_code == 200
    assert "access" in res.data
    created = User.objects.get(email="googleuser@example.com")
    assert created.first_name == "Goog"
    assert not created.has_usable_password()


@patch("apps.users.views.google_id_token.verify_oauth2_token")
def test_google_auth_logs_in_existing_user_by_email(mock_verify, api_client, user):
    mock_verify.return_value = _payload(email=user.email)

    res = api_client.post("/api/v1/auth/google/", {"id_token": "fake-token"}, format="json")

    assert res.status_code == 200
    assert res.data["user"]["email"] == user.email
    # No duplicate account should have been created.
    assert User.objects.filter(email=user.email).count() == 1


@patch("apps.users.views.google_id_token.verify_oauth2_token")
def test_google_auth_rejects_unverified_email(mock_verify, api_client):
    mock_verify.return_value = _payload(email_verified=False)

    res = api_client.post("/api/v1/auth/google/", {"id_token": "fake-token"}, format="json")

    assert res.status_code == 400
    assert not User.objects.filter(email="googleuser@example.com").exists()


@patch("apps.users.views.google_id_token.verify_oauth2_token", side_effect=ValueError("bad token"))
def test_google_auth_rejects_invalid_token(mock_verify, api_client):
    res = api_client.post("/api/v1/auth/google/", {"id_token": "garbage"}, format="json")

    assert res.status_code == 400


@patch("apps.users.views.google_id_token.verify_oauth2_token")
def test_google_auth_matches_google_id_before_email(mock_verify, api_client, user):
    user.google_sub = "google-sub-123"
    user.save()
    # The Gmail address changed, but the Google account (sub) is the same.
    mock_verify.return_value = _payload(email="renamed@example.com")

    res = api_client.post("/api/v1/auth/google/", {"id_token": "t"}, format="json")

    assert res.status_code == 200
    assert res.data["user"]["id"] == user.id
    assert User.objects.count() == 1


@patch("apps.users.views.google_id_token.verify_oauth2_token")
def test_google_auth_links_google_id_on_email_match(mock_verify, api_client, user):
    mock_verify.return_value = _payload(email=user.email)

    api_client.post("/api/v1/auth/google/", {"id_token": "t"}, format="json")

    user.refresh_from_db()
    assert user.google_sub == "google-sub-123"


@patch("apps.users.views.google_id_token.verify_oauth2_token")
def test_google_auth_refuses_closed_account(mock_verify, api_client, user):
    user.google_sub = "google-sub-123"
    user.is_active = False
    user.save()
    mock_verify.return_value = _payload()

    res = api_client.post("/api/v1/auth/google/", {"id_token": "t"}, format="json")

    assert res.status_code == 403


@patch("apps.users.views.google_id_token.verify_oauth2_token")
def test_connect_google_rejects_account_linked_elsewhere(mock_verify, auth_client, other_user):
    other_user.google_sub = "google-sub-123"
    other_user.save()
    mock_verify.return_value = _payload()

    res = auth_client.post("/api/v1/users/me/google/", {"id_token": "t"}, format="json")

    assert res.status_code == 409


def test_disconnect_google_requires_a_password(api_client):
    google_only = User.objects.create_user(username="g@example.com", email="g@example.com", password=None, google_sub="s1")
    api_client.force_authenticate(google_only)

    res = api_client.delete("/api/v1/users/me/google/")

    assert res.status_code == 400
    google_only.refresh_from_db()
    assert google_only.google_sub == "s1"
