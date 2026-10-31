import secrets

import pytest
from django.contrib.auth import get_user_model

User = get_user_model()

pytestmark = pytest.mark.django_db

# Generated per run so no password-like literals live in the repo.
STRONG = secrets.token_urlsafe(16)


def test_register_creates_user_and_returns_tokens(api_client):
    res = api_client.post(
        "/api/v1/auth/register/",
        {"email": "new@example.com", "password": STRONG, "password_confirm": STRONG, "first_name": "New", "last_name": "User"},
        format="json",
    )
    assert res.status_code == 201
    assert "access" in res.data
    assert "refresh" in res.data
    assert res.data["user"]["email"] == "new@example.com"
    assert User.objects.filter(email="new@example.com").exists()


def test_register_duplicate_email_fails(api_client):
    User.objects.create_user(username="dup@example.com", email="dup@example.com", password=STRONG)

    res = api_client.post(
        "/api/v1/auth/register/",
        {"email": "dup@example.com", "password": STRONG, "password_confirm": STRONG, "first_name": "A", "last_name": "B"},
        format="json",
    )
    assert res.status_code == 400


def test_register_weak_password_rejected(api_client):
    res = api_client.post(
        "/api/v1/auth/register/",
        {"email": "weak@example.com", "password": "123", "password_confirm": "123", "first_name": "A", "last_name": "B"},
        format="json",
    )
    assert res.status_code == 400
    assert not User.objects.filter(email="weak@example.com").exists()


def test_register_rejects_mismatched_password_confirmation(api_client):
    res = api_client.post(
        "/api/v1/auth/register/",
        {"email": "typo@example.com", "password": STRONG, "password_confirm": STRONG + "x", "first_name": "A", "last_name": "B"},
        format="json",
    )

    assert res.status_code == 400
    assert "password_confirm" in res.data
