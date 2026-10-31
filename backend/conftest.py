import pytest
from rest_framework.test import APIClient

from apps.core.factories import UserFactory


@pytest.fixture
def api_client():
    return APIClient()


@pytest.fixture
def user(db):
    return UserFactory(password="TestPass123!")


@pytest.fixture
def other_user(db):
    return UserFactory(password="TestPass123!")


@pytest.fixture
def auth_client(api_client, user):
    api_client.force_authenticate(user=user)
    return api_client


@pytest.fixture
def other_auth_client(api_client, other_user):
    client = APIClient()
    client.force_authenticate(user=other_user)
    return client


@pytest.fixture
def staff_user(db):
    return UserFactory(password="TestPass123!", is_staff=True)


@pytest.fixture
def staff_client(staff_user):
    client = APIClient()
    client.force_authenticate(user=staff_user)
    return client


@pytest.fixture(autouse=True)
def _clear_cache():
    """Throttle counters and cached views live in the cache; start every test clean."""
    from django.core.cache import cache

    cache.clear()
