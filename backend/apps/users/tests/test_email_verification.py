import re
import secrets
from unittest.mock import patch

import pytest
from django.core import signing

from apps.core.factories import UserFactory
from apps.users.verification import SALT, make_token

pytestmark = pytest.mark.django_db


def _register(api_client, email="new@example.com"):
    password = secrets.token_urlsafe(16)
    return api_client.post(
        "/api/v1/auth/register/",
        {"email": email, "username": email, "password": password, "password_confirm": password},
        format="json",
    )


def _link_token(body):
    return re.search(r"token=(\S+)", body).group(1)


def test_sign_up_sends_a_verification_link_that_confirms_the_email(api_client, mailoutbox, django_capture_on_commit_callbacks):
    with django_capture_on_commit_callbacks(execute=True):
        res = _register(api_client)

    assert res.status_code == 201, res.data
    assert res.data["user"]["email_verified"] is False
    assert mailoutbox[0].to == ["new@example.com"] and "/verify-email?token=" in mailoutbox[0].body

    confirm = api_client.post("/api/v1/auth/verify-email/", {"token": _link_token(mailoutbox[0].body)}, format="json")

    assert confirm.status_code == 200 and confirm.data["email"] == "new@example.com"
    access = res.data["access"]
    me = api_client.get("/api/v1/users/me/", HTTP_AUTHORIZATION=f"Bearer {access}").data
    assert me["email_verified"] is True


def test_bad_expired_or_stale_links_are_rejected(api_client):
    user = UserFactory()
    assert api_client.post("/api/v1/auth/verify-email/", {"token": "nonsense"}, format="json").status_code == 400

    stale = signing.dumps({"u": str(user.pk), "e": "old@example.com"}, salt=SALT, compress=True)
    assert api_client.post("/api/v1/auth/verify-email/", {"token": stale}, format="json").status_code == 400

    token = make_token(user)
    with patch("apps.users.verification.MAX_AGE", -1):
        assert api_client.post("/api/v1/auth/verify-email/", {"token": token}, format="json").status_code == 400


def test_resend_requires_sign_in(api_client):
    assert api_client.post("/api/v1/auth/verify-email/resend/").status_code == 401


def test_resend_only_for_unverified_users(auth_client, user, mailoutbox):
    res = auth_client.post("/api/v1/auth/verify-email/resend/")
    assert res.status_code == 200 and len(mailoutbox) == 1

    user.email_verified = True
    user.save()
    res = auth_client.post("/api/v1/auth/verify-email/resend/")
    assert "already confirmed" in res.data["detail"] and len(mailoutbox) == 1


@patch("apps.users.views.verify_google_id_token")
def test_google_sign_in_counts_as_verified(mock_verify, api_client):
    existing = UserFactory(email="ann@example.com")
    mock_verify.return_value = {"sub": "g-1", "email": "ann@example.com", "email_verified": True}

    res = api_client.post("/api/v1/auth/google/", {"id_token": "x"}, format="json")

    assert res.status_code == 200 and res.data["user"]["email_verified"] is True
    existing.refresh_from_db()
    assert existing.email_verified


def test_email_verified_cannot_be_set_by_the_user(auth_client):
    res = auth_client.patch("/api/v1/users/me/", {"email_verified": True}, format="json")
    assert res.status_code == 200 and res.data["email_verified"] is False
