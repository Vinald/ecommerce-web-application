import pytest

import apps.marketing.views as marketing_views
from apps.marketing.models import ContactMessage

pytestmark = pytest.mark.django_db


@pytest.fixture(autouse=True)
def _no_op_contact_notification(monkeypatch):
    monkeypatch.setattr(marketing_views.send_contact_notification, "delay", lambda *a, **k: None)


def test_contact_form_creates_message(api_client):
    res = api_client.post(
        "/api/v1/newsletter/contact/",
        {"name": "Jane Doe", "email": "jane@example.com", "message": "Do you stock ESP32-CAM boards?"},
        format="json",
    )

    assert res.status_code == 201
    contact = ContactMessage.objects.get()
    assert contact.name == "Jane Doe"
    assert contact.email == "jane@example.com"
    assert contact.message == "Do you stock ESP32-CAM boards?"


def test_contact_form_requires_all_fields(api_client):
    res = api_client.post("/api/v1/newsletter/contact/", {"name": "Jane Doe"}, format="json")

    assert res.status_code == 400
    assert not ContactMessage.objects.exists()


def test_contact_form_rejects_invalid_email(api_client):
    res = api_client.post(
        "/api/v1/newsletter/contact/",
        {"name": "Jane Doe", "email": "not-an-email", "message": "Hello"},
        format="json",
    )

    assert res.status_code == 400


def test_contact_form_accepts_topic_phone_and_order_reference(api_client):
    res = api_client.post(
        "/api/v1/newsletter/contact/",
        {
            "topic": "order",
            "name": "Jane Doe",
            "email": "jane@example.com",
            "phone": "0772123456",
            "order_reference": "1a2b3c4d",
            "message": "Where is my order?",
        },
        format="json",
    )

    assert res.status_code == 201
    contact = ContactMessage.objects.get()
    assert contact.topic == ContactMessage.Topic.ORDER
    assert contact.order_reference == "1a2b3c4d"


def test_contact_form_is_rate_limited(api_client, settings):
    body = {"name": "Bot", "email": "bot@example.com", "message": "spam"}
    statuses = [api_client.post("/api/v1/newsletter/contact/", body, format="json").status_code for _ in range(12)]

    assert statuses[:10] == [201] * 10
    assert statuses[10:] == [429, 429]
