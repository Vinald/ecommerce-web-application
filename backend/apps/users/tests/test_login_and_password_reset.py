from unittest.mock import patch

import pytest
from django.contrib.auth.tokens import default_token_generator
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode

pytestmark = pytest.mark.django_db


def test_login_with_correct_credentials(api_client, user):
    res = api_client.post(
        "/api/v1/auth/token/", {"email": user.email, "password": "TestPass123!"}, format="json"
    )
    assert res.status_code == 200
    assert "access" in res.data


def test_login_with_wrong_password_fails(api_client, user):
    res = api_client.post(
        "/api/v1/auth/token/", {"email": user.email, "password": "WrongPassword!"}, format="json"
    )
    assert res.status_code == 401


@patch("apps.users.views.send_password_reset_email.delay")
def test_password_reset_request_existing_email_dispatches_task(mock_delay, api_client, user):
    res = api_client.post("/api/v1/auth/password-reset/", {"email": user.email}, format="json")
    assert res.status_code == 200
    mock_delay.assert_called_once()


@patch("apps.users.views.send_password_reset_email.delay")
def test_password_reset_request_unknown_email_gives_same_response(mock_delay, api_client, user):
    known = api_client.post("/api/v1/auth/password-reset/", {"email": user.email}, format="json")
    unknown = api_client.post(
        "/api/v1/auth/password-reset/", {"email": "nobody@example.com"}, format="json"
    )

    # Same status and body regardless of whether the email matched, so no user enumeration.
    assert known.status_code == unknown.status_code == 200
    assert known.data == unknown.data
    # Only the real user's reset should have actually dispatched an email task.
    mock_delay.assert_called_once()


def test_password_reset_confirm_with_valid_token_changes_password(api_client, user):
    uid = urlsafe_base64_encode(force_bytes(user.pk))
    token = default_token_generator.make_token(user)

    res = api_client.post(
        "/api/v1/auth/password-reset/confirm/",
        {"uid": uid, "token": token, "new_password": "BrandNewPass!23"},
        format="json",
    )
    assert res.status_code == 200

    user.refresh_from_db()
    assert user.check_password("BrandNewPass!23")


def test_password_reset_confirm_with_invalid_token_fails(api_client, user):
    uid = urlsafe_base64_encode(force_bytes(user.pk))

    res = api_client.post(
        "/api/v1/auth/password-reset/confirm/",
        {"uid": uid, "token": "not-a-real-token", "new_password": "BrandNewPass!23"},
        format="json",
    )
    assert res.status_code == 400

    user.refresh_from_db()
    assert user.check_password("TestPass123!")


def test_login_is_rate_limited_per_ip(api_client, user):
    import secrets

    def attempt(**headers):
        guess = secrets.token_hex(8)  # generated, never a literal
        return api_client.post("/api/v1/auth/token/", {"email": user.email, "password": guess}, format="json", **headers)

    statuses = [attempt().status_code for _ in range(20)]
    assert 429 not in statuses

    assert attempt().status_code == 429
    # Faking X-Forwarded-For doesn't get a fresh allowance (no trusted proxies in dev).
    assert attempt(HTTP_X_FORWARDED_FOR="203.0.113.7").status_code == 429
