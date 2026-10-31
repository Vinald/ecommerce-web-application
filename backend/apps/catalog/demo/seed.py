"""
Seeding and clearing demo data. Everything created here is flagged
`is_demo=True` (products, categories, brands) or belongs to the demo
customer (orders), so `clear()` never touches real store data.
"""

import random
from dataclasses import dataclass
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.utils import timezone
from django.utils.text import slugify

from apps.catalog.models import Brand, Category, Product, ProductImage, ProductVariant, Review
from apps.delivery.models import DeliveryZone, PickupStation
from apps.orders.models import Order, OrderItem
from apps.promotions.models import FlashSale

from . import generator
from .curated import CURATED_PRODUCTS, DEMO_SALES, DEPARTMENTS, SUBCATEGORIES
from .images import DEMO_IMAGES_DIR, MEDIA_PREFIX, DemoMedia, delete_stored_demo_media, photos_for

DEMO_CUSTOMER_EMAIL = "demo.customer@example.com"
DEMO_SHIPPING_ADDRESS = {
    "line1": "Plot 22 Bombo Road",
    "line2": "",
    "city": "Kampala",
    "region": "Central Region",
    "postal_code": "",
    "country": "UG",
}
CURATED_BRAND_NAMES = {
    "raspberry-pi": "Raspberry Pi",
    "arduino": "Arduino",
    "espressif": "Espressif",
    "kingston": "Kingston",
    "jbl": "JBL",
    "philips": "Philips",
}
MAX_GENERATED_ORDERS = 300
DEMO_REVIEWER_EMAIL = "demo.reviewer{}@example.com"
DEMO_REVIEWERS = [
    ("Sarah", "Nakato"), ("Brian", "Okello"), ("Grace", "Namubiru"), ("Joseph", "Mugisha"), ("Esther", "Achieng"),
    ("David", "Ssemakula"), ("Ruth", "Nansubuga"), ("Isaac", "Opio"), ("Mercy", "Atim"), ("Daniel", "Kato"),
    ("Agnes", "Nalwoga"), ("Patrick", "Tumusiime"), ("Faith", "Akello"), ("Moses", "Wasswa"), ("Juliet", "Babirye"),
    ("Samuel", "Byaruhanga"), ("Doreen", "Auma"), ("Kenneth", "Lubega"), ("Prossy", "Nambi"), ("Henry", "Ochieng"),
]
REVIEW_TEXT = {
    5: [("Excellent!", "Exactly as described and works perfectly. Delivery was quick too."),
        ("Very happy", "Great quality for the price. Would buy again."),
        ("Highly recommend", "Genuine product, well packed, arrived on time."),
        ("Worth it", "Better than I expected. Thank you!")],
    4: [("Good value", "Works well. Packaging could be better but no complaints."),
        ("Pleased", "Good product, took a day longer than expected to arrive."),
        ("Nice", "Does the job. Happy with it so far.")],
    3: [("It's okay", "Average quality, but fine for the price."),
        ("Decent", "Works, though not quite what I expected.")],
    2: [("Not great", "Quality is lower than I hoped.")],
    1: [("Disappointed", "Stopped working after a few days. Had to return it.")],
}
DEMO_PICKUP_STATIONS = [
    ("Kampala Road Pickup Point", "Plot 10 Kampala Road, Kampala", "Mon-Sat 8am-7pm"),
    ("Ntinda Pickup Point", "Ntinda Shopping Centre, Ntinda", "Mon-Sat 9am-6pm"),
    ("Entebbe Pickup Point", "Victoria Mall, Entebbe", "Mon-Sun 10am-6pm"),
]


@dataclass
class ClearResult:
    products: int = 0
    deactivated: int = 0
    categories: int = 0
    brands: int = 0
    orders: int = 0
    files: int = 0


@dataclass
class SeedResult:
    products: int = 0
    skipped: int = 0
    variants: int = 0
    images: int = 0
    orders: int = 0
    reviews: int = 0
    flash_sales: int = 0


def _delete_legacy_file(field_file):
    """Files from older seeds live outside MEDIA_PREFIX; delete them one by one."""
    if field_file and not field_file.name.startswith(f"{MEDIA_PREFIX}/"):
        field_file.delete(save=False)


def adopt_legacy():
    """
    Flag demo rows created before `is_demo` existed (by the old seed_demo), by
    matching the curated catalog's slugs, so clear() can remove them. Opt-in
    via `seed_demo --adopt-legacy`, since a real product could share a slug.
    """
    category_slugs = [slug for slug, _ in DEPARTMENTS] + [slug for slug, _, _ in SUBCATEGORIES]
    return (
        Product.objects.filter(slug__in=[p["slug"] for p in CURATED_PRODUCTS], is_demo=False).update(is_demo=True)
        + Category.objects.filter(slug__in=category_slugs, is_demo=False).update(is_demo=True)
        + Brand.objects.filter(slug__in=CURATED_BRAND_NAMES.keys(), is_demo=False).update(is_demo=True)
    )


def clear():
    result = ClearResult()
    demo_users = get_user_model().objects.filter(email=DEMO_CUSTOMER_EMAIL)

    demo_orders = Order.objects.filter(user__in=demo_users)
    result.orders = demo_orders.count()
    demo_orders.delete()

    demo_products = Product.objects.filter(is_demo=True)
    # A real order may reference a demo product (e.g. a test purchase in dev).
    # Deleting it would break that order, so hide it from the store instead.
    in_real_orders = demo_products.filter(variants__orderitem__isnull=False).distinct()
    result.deactivated = in_real_orders.update(is_active=False)
    deletable = demo_products.exclude(pk__in=in_real_orders.values("pk"))
    for image in ProductImage.objects.filter(product__in=deletable):
        _delete_legacy_file(image.image)
    result.products = deletable.count()
    deletable.delete()

    # Sub-categories first, then their parents, skipping any still in use.
    while True:
        empty = Category.objects.filter(is_demo=True, products__isnull=True, children__isnull=True)
        if not empty.exists():
            break
        for category in empty:
            _delete_legacy_file(category.image)
        result.categories += empty.count()
        empty.delete()

    empty_brands = Brand.objects.filter(is_demo=True, products__isnull=True)
    result.brands = empty_brands.count()
    empty_brands.delete()

    demo_users.filter(orders__isnull=True).delete()
    get_user_model().objects.filter(email__startswith="demo.reviewer", email__endswith="@example.com").delete()
    PickupStation.objects.filter(is_demo=True, orders__isnull=True).delete()
    result.files = delete_stored_demo_media()
    return result


def seed(extra_products=0, images=True):
    """Seed the curated catalog plus `extra_products` generated ones. Call clear() first."""
    result = SeedResult()
    media = DemoMedia(enabled=images)

    categories = {}

    def ensure_category(slug, name, parent, position):
        category = Category.objects.filter(slug=slug).first()
        if category is None:
            stored = media.store(DEMO_IMAGES_DIR / f"category-{slug}.jpg")
            category = Category.objects.create(
                slug=slug, name=name, parent=parent, position=position, is_demo=True, image=stored or ""
            )
        categories[slug] = category

    for position, (slug, name) in enumerate(DEPARTMENTS):
        ensure_category(slug, name, None, position)
    for position, (slug, name, parent_slug) in enumerate(SUBCATEGORIES):
        ensure_category(slug, name, categories[parent_slug], position)

    brands = {}

    def brand_for(name):
        if not name:
            return None
        slug = slugify(name)
        if slug not in brands:
            brands[slug] = Brand.objects.filter(slug=slug).first() or Brand.objects.create(slug=slug, name=name, is_demo=True)
        return brands[slug]

    taken_slugs = set(Product.objects.values_list("slug", flat=True))
    taken_skus = set(ProductVariant.objects.values_list("sku", flat=True))

    # Normalise curated and generated products into one shape.
    specs = []
    for data in CURATED_PRODUCTS:
        if data["slug"] in taken_slugs or any(v["sku"] in taken_skus for v in data["variants"]):
            result.skipped += 1  # a real product already uses this slug/SKU: leave it alone
            continue
        photo = DEMO_IMAGES_DIR / f"{data['slug']}.jpg"
        specs.append({
            **{k: v for k, v in data.items() if k not in ("category", "brand")},
            "category_slug": data["category"],
            "brand_name": CURATED_BRAND_NAMES.get(data.get("brand")),
            "photos": [photo] if photo.exists() else [],
        })
    curated_slugs = {s["slug"] for s in specs}
    curated_skus = {v["sku"] for s in specs for v in s["variants"]}

    generated = generator.generate(
        extra_products, taken_slugs=taken_slugs | curated_slugs, taken_skus=taken_skus | curated_skus
    )
    for index, spec in enumerate(generated):
        group = photos_for(spec.pop("photo_group"))
        # 1-3 photos per product, rotated so neighbours don't all lead with the same one.
        count = min(len(group), 1 + index % 3)
        spec["photos"] = [group[(index + i) % len(group)] for i in range(count)] if group else []
        specs.append(spec)

    products, variants, product_images = [], [], []
    for spec in specs:
        product = Product(
            category=categories[spec["category_slug"]],
            brand=brand_for(spec["brand_name"]),
            name=spec["name"],
            slug=spec["slug"],
            description=spec["description"],
            price=spec["price"],
            compare_at_price=spec.get("compare_at_price"),
            is_featured=spec.get("is_featured", False),
            is_demo=True,
        )
        products.append((product, spec))
        for variant in spec["variants"]:
            variants.append(ProductVariant(product=product, **variant))
        for position, path in enumerate(spec["photos"]):
            stored = media.store(path)
            if stored:
                product_images.append(ProductImage(product=product, image=stored, alt_text=spec["name"], position=position))

    Product.objects.bulk_create([p for p, _ in products], batch_size=500)
    ProductVariant.objects.bulk_create(variants, batch_size=1000)
    ProductImage.objects.bulk_create(product_images, batch_size=1000)

    # created_at is auto_now_add, so backdate generated products afterwards to
    # spread "New arrivals" over the last six months.
    backdated = []
    for product, spec in products:
        if "created_at" in spec:
            product.created_at = spec["created_at"]
            backdated.append(product)
    Product.objects.bulk_update(backdated, ["created_at"], batch_size=500)

    result.products, result.variants, result.images = len(products), len(variants), len(product_images)
    result.reviews = _seed_reviews([p for p, _ in products])
    result.orders = _seed_orders({v.sku: v for v in variants}, generated_variants=[v for v in variants if v.sku.startswith("DMO-")])
    result.flash_sales = _seed_flash_sales([p for p, _ in products])
    return result


def _seed_flash_sales(products) -> int:
    """A handful of live flash sales for the homepage rail, ending over the next week.

    They're deleted with their demo products by `clear`. Re-seed (or add some in
    the admin) once they've ended.
    """
    rng = random.Random(13)
    candidates = [p for p in products if p.price >= 20000]
    now = timezone.now()
    sales = []
    for i, product in enumerate(rng.sample(candidates, min(10, len(candidates)))):
        quantity = rng.choice([20, 30, 50, 80, 100])
        sales.append(
            FlashSale(
                product=product,
                sale_price=int(round(product.price * rng.uniform(0.6, 0.85), -2)),
                starts_at=now - timedelta(hours=1),
                ends_at=now + timedelta(hours=[6, 12, 24, 48, 72, 120, 168][i % 7]),
                quantity=quantity,
                sold=int(quantity * rng.uniform(0.1, 0.85)),
            )
        )
    FlashSale.objects.bulk_create(sales)
    return len(sales)


def _seed_orders(variants_by_sku, generated_variants):
    """Demo orders so best sellers and order history have data. Order side effects (emails) only run from API views."""
    user_model = get_user_model()
    customer, created = user_model.objects.get_or_create(
        email=DEMO_CUSTOMER_EMAIL,
        defaults={"username": DEMO_CUSTOMER_EMAIL, "first_name": "Demo", "last_name": "Customer"},
    )
    if created:
        customer.set_unusable_password()
        customer.save(update_fields=["password"])

    rng = random.Random(7)
    now = timezone.now()
    baskets = [[(variants_by_sku[sku], qty)] for sku, qty in DEMO_SALES if sku in variants_by_sku]

    in_stock = [v for v in generated_variants if v.stock_quantity > 0]
    if in_stock:
        # A small set of popular items gets most of the sales, like a real store.
        popular = rng.sample(in_stock, k=min(60, len(in_stock)))
        for _ in range(min(MAX_GENERATED_ORDERS, len(generated_variants) // 3)):
            picks = [
                rng.choice(popular) if rng.random() < 0.7 else rng.choice(in_stock)
                for _ in range(rng.choice([1, 1, 1, 2, 2, 3]))
            ]
            baskets.append([(v, rng.choice([1, 1, 1, 2, 3])) for v in picks])

    zones = list(DeliveryZone.objects.filter(is_active=True))
    stations = list(PickupStation.objects.filter(is_demo=True))
    if not stations:
        stations = [
            PickupStation.objects.create(name=name, address=address, opening_hours=hours, position=i, is_demo=True)
            for i, (name, address, hours) in enumerate(DEMO_PICKUP_STATIONS)
        ]
    # (status, payment) combinations per delivery method, weighted toward completed orders.
    S, P = Order.Status, Order.PaymentStatus
    lifecycles = {
        Order.DeliveryMethod.DELIVERY: [(S.DELIVERED, P.PAID)] * 5 + [(S.CONFIRMED, P.PAID)] * 2
        + [(S.OUT_FOR_DELIVERY, P.UNPAID), (S.PACKED, P.PAID), (S.PENDING, P.UNPAID), (S.CANCELLED, P.UNPAID)],
        Order.DeliveryMethod.PICKUP: [(S.DELIVERED, P.PAID)] * 3 + [(S.READY_FOR_PICKUP, P.UNPAID), (S.CONFIRMED, P.PAID)],
    }

    orders, items = [], []
    for basket in baskets:
        lines = [(v, qty, v.price_override_cents or v.product.price) for v, qty in basket]
        subtotal = sum(qty * price for _, qty, price in lines)
        order = Order(user=customer, currency="UGX", subtotal_cents=subtotal)
        if rng.random() < 0.15:
            order.channel, order.delivery_method = Order.Channel.POS, Order.DeliveryMethod.IN_STORE
            order.status, order.payment_status = S.DELIVERED, P.PAID
            order.shipping_address = {"channel": "in_store"}
        else:
            pickup = rng.random() < 0.25 and stations
            order.delivery_method = Order.DeliveryMethod.PICKUP if pickup else Order.DeliveryMethod.DELIVERY
            order.status, order.payment_status = rng.choice(lifecycles[order.delivery_method])
            if pickup:
                order.pickup_station = rng.choice(stations)
                order.shipping_address = {}
            else:
                order.delivery_zone = rng.choice(zones) if zones else None
                order.delivery_fee_cents = order.delivery_zone.fee if order.delivery_zone else 0
                order.shipping_address = DEMO_SHIPPING_ADDRESS
            order.contact_phone = "0700 000000"
        order.total_cents = subtotal + order.delivery_fee_cents
        orders.append(order)
        items += [OrderItem(order=order, variant=v, quantity=qty, unit_price=price) for v, qty, price in lines]

    Order.objects.bulk_create(orders, batch_size=500)
    OrderItem.objects.bulk_create(items, batch_size=1000)
    for order in orders:
        order.created_at = now - timedelta(days=rng.uniform(0, 120))
    Order.objects.bulk_update(orders, ["created_at"], batch_size=500)
    return len(orders)


def _seed_reviews(products) -> int:
    """Demo reviews (mostly 4-5 stars) from demo reviewer accounts, then product rating totals in one pass."""
    user_model = get_user_model()
    reviewers = []
    for i, (first, last) in enumerate(DEMO_REVIEWERS):
        user, created = user_model.objects.get_or_create(
            email=DEMO_REVIEWER_EMAIL.format(i), defaults={"username": DEMO_REVIEWER_EMAIL.format(i), "first_name": first, "last_name": last}
        )
        if created:
            user.set_unusable_password()
            user.save(update_fields=["password"])
        reviewers.append(user)

    rng = random.Random(11)
    reviews = []
    for product in products:
        if rng.random() < 0.4:
            continue  # plenty of products have no reviews yet, like a real store
        for reviewer in rng.sample(reviewers, k=rng.randint(1, 12)):
            rating = rng.choices([5, 4, 3, 2, 1], weights=[50, 30, 11, 5, 4])[0]
            title, body = rng.choice(REVIEW_TEXT[rating])
            reviews.append(Review(product=product, user=reviewer, rating=rating, title=title, body=body, verified_purchase=True))
    Review.objects.bulk_create(reviews, batch_size=1000)  # bulk: skips per-review save(), so totals are set below

    from django.db.models import Avg, Count

    from apps.catalog.reviews import rating_score

    totals = Review.objects.filter(product__in=products).values("product").annotate(avg=Avg("rating"), n=Count("id"))
    by_id = {t["product"]: t for t in totals}
    for product in products:
        t = by_id.get(product.pk)
        product.rating_avg, product.rating_count = (round(t["avg"], 2), t["n"]) if t else (0, 0)
        product.rating_score = rating_score(product.rating_avg, product.rating_count)
    Product.objects.bulk_update(products, ["rating_avg", "rating_count", "rating_score"], batch_size=500)
    return len(reviews)
