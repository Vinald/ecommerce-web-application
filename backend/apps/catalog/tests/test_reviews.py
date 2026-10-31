import pytest

from apps.catalog.models import Product, Review
from apps.core.factories import OrderFactory, OrderItemFactory, ProductFactory, ProductVariantFactory, UserFactory
from apps.orders.models import Order

pytestmark = pytest.mark.django_db


def bought(user, product, status=Order.Status.DELIVERED):
    order = OrderFactory(user=user, status=status)
    OrderItemFactory(order=order, variant=ProductVariantFactory(product=product))
    return order


def url(product):
    return f"/api/v1/catalog/products/{product.slug}/reviews/"


def test_only_customers_who_received_the_product_can_review(auth_client, user):
    product = ProductFactory()
    assert auth_client.post(url(product), {"rating": 5}, format="json").status_code == 403

    bought(user, product, status=Order.Status.OUT_FOR_DELIVERY)  # not received yet
    assert auth_client.post(url(product), {"rating": 5}, format="json").status_code == 403

    bought(user, product)
    res = auth_client.post(url(product), {"rating": 5, "title": "Great", "body": "Works well"}, format="json")
    assert res.status_code == 201
    assert res.data["verified_purchase"] is True


def test_anonymous_users_can_read_but_not_post(api_client):
    product = ProductFactory()
    assert api_client.get(url(product)).status_code == 200
    assert api_client.post(url(product), {"rating": 5}, format="json").status_code == 401


def test_one_review_per_customer(auth_client, user):
    product = ProductFactory()
    bought(user, product)
    auth_client.post(url(product), {"rating": 4}, format="json")

    assert auth_client.post(url(product), {"rating": 1}, format="json").status_code == 400


def test_rating_must_be_one_to_five(auth_client, user):
    product = ProductFactory()
    bought(user, product)

    assert auth_client.post(url(product), {"rating": 6}, format="json").status_code == 400


def test_product_rating_stays_in_sync():
    product = ProductFactory()
    a = Review.objects.create(product=product, user=UserFactory(), rating=5)
    Review.objects.create(product=product, user=UserFactory(), rating=3)
    product.refresh_from_db()
    assert (float(product.rating_avg), product.rating_count) == (4.0, 2)

    a.status = Review.Status.HIDDEN  # moderated away
    a.save()
    product.refresh_from_db()
    assert (float(product.rating_avg), product.rating_count) == (3.0, 1)

    Review.objects.get(rating=3).delete()
    product.refresh_from_db()
    assert (float(product.rating_avg), product.rating_count) == (0.0, 0)


def test_summary_and_privacy(auth_client, user):
    product = ProductFactory()
    reviewer = UserFactory(first_name="Sarah", last_name="Nakato")
    Review.objects.create(product=product, user=reviewer, rating=5, title="Love it")
    Review.objects.create(product=product, user=UserFactory(), rating=4)
    Review.objects.create(product=product, user=UserFactory(), rating=1, status=Review.Status.HIDDEN)
    bought(user, product)

    data = auth_client.get(url(product)).data

    assert data["count"] == 2  # hidden review excluded
    assert data["summary"]["breakdown"] == {"5": 1, "4": 1, "3": 0, "2": 0, "1": 0}
    assert data["summary"]["average"] == 4.5
    assert data["summary"]["can_review"] is True
    assert {r["author"] for r in data["results"]} >= {"Sarah N."}  # first name + initial only


def test_customers_edit_and_delete_only_their_own_review(auth_client, user):
    product = ProductFactory()
    mine = Review.objects.create(product=product, user=user, rating=2)
    theirs = Review.objects.create(product=product, user=UserFactory(), rating=5)

    assert auth_client.patch(f"/api/v1/catalog/reviews/{mine.id}/", {"rating": 4}, format="json").status_code == 200
    assert auth_client.patch(f"/api/v1/catalog/reviews/{theirs.id}/", {"rating": 1}, format="json").status_code == 404
    assert auth_client.delete(f"/api/v1/catalog/reviews/{mine.id}/").status_code == 204
    product.refresh_from_db()
    assert product.rating_count == 1


def test_reading_reviews_is_not_rate_limited(api_client):
    product = ProductFactory()
    assert all(api_client.get(url(product)).status_code == 200 for _ in range(15))


def test_top_rated_weighs_review_count(api_client):
    one_review = ProductFactory(name="One five-star review")
    many_reviews = ProductFactory(name="Many good reviews")
    Review.objects.create(product=one_review, user=UserFactory(), rating=5)
    for rating in [5, 5, 5, 4, 5, 5, 4, 5, 5, 5]:
        Review.objects.create(product=many_reviews, user=UserFactory(), rating=rating)

    names = [p["name"] for p in api_client.get("/api/v1/catalog/products/?ordering=-rating_score").data["results"]]

    assert names.index("Many good reviews") < names.index("One five-star review")
    assert Product.objects.get(name="One five-star review").rating_count == 1
