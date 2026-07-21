import pytest

from apps.marketing.models import NewsletterSubscriber

pytestmark = pytest.mark.django_db


def test_subscribe_creates_subscriber(api_client):
    res = api_client.post("/api/v1/newsletter/subscribe/", {"email": "new@example.com"}, format="json")

    assert res.status_code == 201
    assert NewsletterSubscriber.objects.filter(email="new@example.com").exists()


def test_subscribing_same_email_twice_is_idempotent(api_client):
    first = api_client.post("/api/v1/newsletter/subscribe/", {"email": "dup@example.com"}, format="json")
    second = api_client.post("/api/v1/newsletter/subscribe/", {"email": "dup@example.com"}, format="json")

    assert first.status_code == 201
    assert second.status_code == 201
    assert NewsletterSubscriber.objects.filter(email="dup@example.com").count() == 1


def test_subscribe_rejects_invalid_email(api_client):
    res = api_client.post("/api/v1/newsletter/subscribe/", {"email": "not-an-email"}, format="json")

    assert res.status_code == 400
