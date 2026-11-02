from unittest.mock import patch

import pyotp
import pytest
from django.core.management import call_command
from django.urls import reverse
from django.utils import timezone

from apps.core.factories import UserFactory
from apps.users import two_factor

pytestmark = pytest.mark.django_db

SUMMARY = "/api/v1/dashboard/summary/"


def code_for(user, step=0):
    """The authenticator code for now (+step 30-second steps, so tests can use a fresh code each time)."""
    totp = pyotp.TOTP(user.totp_secret)
    return totp.generate_otp(totp.timecode(timezone.now()) + step)


def bearer(access):
    return {"HTTP_AUTHORIZATION": f"Bearer {access}"}


def login(api_client, user):
    return api_client.post("/api/v1/auth/token/", {"email": user.email, "password": "TestPass123!"}, format="json")


@pytest.fixture
def staff(db):
    return UserFactory(is_staff=True)


@pytest.fixture
def enrolled_staff(staff):
    two_factor.start_setup(staff)
    staff.recovery = two_factor.enable(staff)
    return staff


# ---- Setup ----

def test_staff_without_two_step_login_are_sent_to_set_it_up(api_client, staff):
    res = login(api_client, staff)
    assert res.status_code == 200 and res.data["user"]["staff_access"] == "setup_two_factor"

    blocked = api_client.get(SUMMARY, **bearer(res.data["access"]))
    assert blocked.status_code == 403
    assert blocked.data["detail"].code == "setup_two_factor"


def test_setting_up_two_step_login_unlocks_staff_tools(api_client, staff):
    access = login(api_client, staff).data["access"]

    setup = api_client.post("/api/v1/users/me/two-factor/setup/", **bearer(access))
    assert setup.status_code == 200
    assert setup.data["otpauth_url"].startswith("otpauth://totp/")
    assert setup.data["qr_code"].startswith("data:image/svg+xml")
    staff.refresh_from_db()
    assert not staff.two_factor_enabled  # not until a code is confirmed

    wrong = api_client.post("/api/v1/users/me/two-factor/enable/", {"code": "000000"}, format="json", **bearer(access))
    assert wrong.status_code == 400

    res = api_client.post(
        "/api/v1/users/me/two-factor/enable/", {"code": code_for(staff)}, format="json", **bearer(access)
    )
    assert res.status_code == 200
    assert len(res.data["recovery_codes"]) == 10
    assert res.data["user"]["staff_access"] == "granted"
    # The fresh tokens count as a two-step sign-in straight away.
    assert api_client.get(SUMMARY, **bearer(res.data["access"])).status_code == 200


def test_setup_cannot_replace_an_active_secret(api_client, enrolled_staff):
    api_client.force_authenticate(enrolled_staff)
    assert api_client.post("/api/v1/users/me/two-factor/setup/").status_code == 400


# ---- Signing in ----

def test_password_sign_in_asks_for_a_code_then_grants_staff_access(api_client, enrolled_staff):
    first = login(api_client, enrolled_staff)
    assert first.status_code == 200
    assert first.data["two_factor_required"] is True and "access" not in first.data

    wrong = api_client.post("/api/v1/auth/two-factor/", {"challenge": first.data["challenge"], "code": "123456"})
    assert wrong.status_code == 400

    res = api_client.post(
        "/api/v1/auth/two-factor/", {"challenge": first.data["challenge"], "code": code_for(enrolled_staff, 1)}
    )
    assert res.status_code == 200
    assert res.data["user"]["staff_access"] == "granted"
    assert api_client.get(SUMMARY, **bearer(res.data["access"])).status_code == 200

    # The refreshed access token keeps the two-step mark.
    refreshed = api_client.post("/api/v1/auth/token/refresh/", {"refresh": res.data["refresh"]})
    assert api_client.get(SUMMARY, **bearer(refreshed.data["access"])).status_code == 200


def test_a_code_works_only_once(api_client, enrolled_staff):
    code = code_for(enrolled_staff, 1)
    challenge = login(api_client, enrolled_staff).data["challenge"]
    assert api_client.post("/api/v1/auth/two-factor/", {"challenge": challenge, "code": code}).status_code == 200
    assert api_client.post("/api/v1/auth/two-factor/", {"challenge": challenge, "code": code}).status_code == 400


def test_recovery_codes_work_once(api_client, enrolled_staff):
    recovery = enrolled_staff.recovery[0]
    challenge = login(api_client, enrolled_staff).data["challenge"]
    ok = api_client.post("/api/v1/auth/two-factor/", {"challenge": challenge, "code": recovery.upper()})
    assert ok.status_code == 200
    assert api_client.post("/api/v1/auth/two-factor/", {"challenge": challenge, "code": recovery}).status_code == 400
    assert two_factor.recovery_codes_left(enrolled_staff) == 9


def test_too_many_wrong_codes_lock_the_account_for_a_while(api_client, enrolled_staff):
    challenge = login(api_client, enrolled_staff).data["challenge"]
    for _ in range(two_factor.MAX_FAILURES):
        api_client.post("/api/v1/auth/two-factor/", {"challenge": challenge, "code": "000000"})
    res = api_client.post("/api/v1/auth/two-factor/", {"challenge": challenge, "code": code_for(enrolled_staff, 1)})
    assert res.status_code == 429


def test_a_tampered_challenge_is_rejected(api_client, enrolled_staff):
    challenge = login(api_client, enrolled_staff).data["challenge"]
    res = api_client.post("/api/v1/auth/two-factor/", {"challenge": challenge + "x", "code": code_for(enrolled_staff, 1)})
    assert res.status_code == 400


def test_a_token_without_the_code_step_cannot_use_staff_tools(api_client, enrolled_staff):
    # e.g. a token issued before two-step login was turned on
    tokens = two_factor.tokens_for(enrolled_staff)
    res = api_client.get(SUMMARY, **bearer(tokens["access"]))
    assert res.status_code == 403 and res.data["detail"].code == "sign_in_again"


def test_customers_with_two_step_login_sign_in_the_same_way(api_client, user):
    two_factor.start_setup(user)
    two_factor.enable(user)
    first = login(api_client, user)
    assert first.data["two_factor_required"] is True
    res = api_client.post("/api/v1/auth/two-factor/", {"challenge": first.data["challenge"], "code": code_for(user, 1)})
    assert res.status_code == 200 and res.data["user"]["staff_access"] is None


@patch("apps.users.views.verify_google_id_token")
def test_google_sign_in_also_asks_for_the_code(mock_verify, api_client, enrolled_staff):
    mock_verify.return_value = {"sub": "g-1", "email": enrolled_staff.email, "email_verified": True}
    res = api_client.post("/api/v1/auth/google/", {"id_token": "x"})
    assert res.status_code == 200 and res.data["two_factor_required"] is True and "access" not in res.data


def test_staff_can_work_without_codes_when_the_setting_is_off(api_client, staff, settings):
    settings.STAFF_REQUIRE_TWO_FACTOR = False
    res = login(api_client, staff)
    assert res.data["user"]["staff_access"] == "granted"
    assert api_client.get(SUMMARY, **bearer(res.data["access"])).status_code == 200


# ---- Managing it ----

def test_turning_it_off_needs_a_code_and_removes_staff_access(api_client, enrolled_staff):
    challenge = login(api_client, enrolled_staff).data["challenge"]
    access = api_client.post(
        "/api/v1/auth/two-factor/", {"challenge": challenge, "code": code_for(enrolled_staff)}
    ).data["access"]

    assert api_client.post("/api/v1/users/me/two-factor/disable/", {"code": "000000"}, **bearer(access)).status_code == 400
    res = api_client.post(
        "/api/v1/users/me/two-factor/disable/", {"code": code_for(enrolled_staff, 1)}, **bearer(access)
    )
    assert res.status_code == 200 and res.data["two_factor_enabled"] is False
    assert api_client.get(SUMMARY, **bearer(access)).status_code == 403
    assert enrolled_staff.recovery_codes.count() == 0


def test_new_recovery_codes_replace_the_old_ones(api_client, enrolled_staff):
    api_client.force_authenticate(enrolled_staff)
    status = api_client.get("/api/v1/users/me/two-factor/").data
    assert status == {"enabled": True, "recovery_codes_left": 10, "required": True}

    res = api_client.post("/api/v1/users/me/two-factor/recovery-codes/", {"code": code_for(enrolled_staff, 1)})
    assert res.status_code == 200
    new_codes = res.data["recovery_codes"]
    challenge = login(api_client, enrolled_staff).data["challenge"]
    old = api_client.post("/api/v1/auth/two-factor/", {"challenge": challenge, "code": enrolled_staff.recovery[0]})
    assert old.status_code == 400
    new = api_client.post("/api/v1/auth/two-factor/", {"challenge": challenge, "code": new_codes[0]})
    assert new.status_code == 200


def test_reset_command_turns_it_off(enrolled_staff):
    call_command("reset_two_factor", enrolled_staff.email.upper())
    enrolled_staff.refresh_from_db()
    assert not enrolled_staff.two_factor_enabled and not enrolled_staff.totp_secret


# ---- Django admin ----

def test_admin_asks_for_the_code_after_the_password(client, enrolled_staff):
    enrolled_staff.is_superuser = True
    enrolled_staff.save()
    login_url = reverse("admin:login")

    res = client.post(login_url, {"username": enrolled_staff.email, "password": "TestPass123!", "next": "/admin/"})
    assert res.status_code == 302
    assert client.get("/admin/").status_code == 302  # not in yet
    page = client.get(login_url + "?next=/admin/").content.decode()
    assert "authenticator app" in page

    wrong = client.post(login_url, {"code": "000000", "next": "/admin/"})
    assert "isn&#x27;t right" in wrong.content.decode()

    res = client.post(login_url, {"code": code_for(enrolled_staff, 1), "next": "/admin/"})
    assert res.status_code == 302 and res["Location"] == "/admin/"
    assert client.get("/admin/").status_code == 200


def test_admin_tells_staff_without_two_step_login_to_set_it_up(client, staff):
    client.force_login(staff)
    page = client.get(reverse("admin:login")).content.decode()
    assert "Set up two-step login" in page and "/account/two-step" in page
    assert client.get("/admin/").status_code == 302


def test_admin_ignores_off_site_next_links(client, enrolled_staff):
    client.force_login(enrolled_staff)
    res = client.post(reverse("admin:login"), {"code": code_for(enrolled_staff, 1), "next": "https://evil.example/"})
    assert res["Location"] == reverse("admin:index")


def test_admin_code_step_can_sign_out(client, staff):
    client.force_login(staff)
    res = client.post(reverse("admin:login"), {"action": "sign-out"})
    assert res.status_code == 302
    assert "_auth_user_id" not in client.session
