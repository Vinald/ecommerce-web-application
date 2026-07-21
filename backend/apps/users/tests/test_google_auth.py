from unittest.mock import patch

import pytest
from django.contrib.auth import get_user_model

User = get_user_model()

pytestmark = pytest.mark.django_db


def _payload(**overrides):
    payload = {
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
