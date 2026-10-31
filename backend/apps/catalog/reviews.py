"""Review rules: who may review, and keeping Product's rating totals in sync."""

from django.db.models import Avg, Count

from apps.orders.models import Order


# Bayesian average: imagine every product starts with PRIOR_WEIGHT reviews of PRIOR_MEAN stars.
# One 5-star review then scores ~3.8, while forty 4.7-star reviews score ~4.6.
PRIOR_MEAN = 3.5
PRIOR_WEIGHT = 5


def rating_score(avg, count) -> float:
    if not count:
        return 0.0
    return round((PRIOR_WEIGHT * PRIOR_MEAN + float(avg) * count) / (PRIOR_WEIGHT + count), 3)


def refresh_rating(product_id) -> None:
    from .models import Product, Review

    totals = Review.objects.filter(product_id=product_id, status=Review.Status.PUBLISHED).aggregate(
        avg=Avg("rating"), count=Count("id")
    )
    avg, count = totals["avg"] or 0, totals["count"]
    Product.objects.filter(pk=product_id).update(
        rating_avg=round(avg, 2), rating_count=count, rating_score=rating_score(avg, count)
    )


def has_received(user, product) -> bool:
    """True if the customer has a delivered (or collected) order containing this product."""
    if not user.is_authenticated:
        return False
    return Order.objects.filter(
        user=user, status=Order.Status.DELIVERED, items__variant__product=product
    ).exists()
