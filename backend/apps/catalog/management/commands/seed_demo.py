from pathlib import Path

from django.contrib.auth import get_user_model
from django.core.files import File
from django.core.management.base import BaseCommand
from django.db import transaction

from apps.catalog.models import Brand, Category, Product, ProductImage, ProductVariant
from apps.orders.models import Order, OrderItem

# Photos keyed by slug: <product-slug>.jpg and category-<category-slug>.jpg
# (credits: demo_images/CREDITS.md). Anything without a file falls back to
# the frontend's placeholder tile.
DEMO_IMAGES_DIR = Path(__file__).resolve().parents[2] / "demo_images"

DEMO_SHIPPING_ADDRESS = {
    "line1": "Plot 22 Bombo Road",
    "line2": "",
    "city": "Kampala",
    "region": "Central Region",
    "postal_code": "00256",
    "country": "UG",
}

# quantities sold per variant SKU, used to seed demo orders so the
# best_sellers endpoint has real data to rank on a fresh install.
DEMO_SALES = [
    ("PHN-A128", 9),
    ("KTL-17", 7),
    ("SNK-42", 6),
    ("RICE-5KG", 12),
    ("EARBUDS-WH", 5),
    ("RPI4-4GB", 5),
    ("RPI4-4GB", 3),
    ("ARD-UNO-R3", 8),
    ("DHT22", 6),
    ("ESP32-DEVKIT", 4),
    ("MB102-830", 10),
    ("HCSR04", 2),
]


# Top-level departments, Jumia/Jiji style. (slug, name)
DEPARTMENTS = [
    ("phones-tablets", "Phones & Tablets"),
    ("computing", "Computing"),
    ("electronics", "Electronics"),
    ("fashion", "Fashion"),
    ("home-kitchen", "Home & Kitchen"),
    ("health-beauty", "Health & Beauty"),
    ("supermarket", "Supermarket"),
    ("sports-fitness", "Sports & Fitness"),
]


def item(category, name, slug, price, description, sku, *, compare_at=None, featured=False, brand=None,
         stock=25, variants=None):
    """Compact builder for a demo product; `variants` overrides the single default variant."""
    return {
        "category": category,
        "brand": brand,
        "name": name,
        "slug": slug,
        "description": description,
        "price": price,
        "compare_at_price": compare_at,
        "is_featured": featured,
        "variants": variants or [{"sku": sku, "attributes": {}, "stock_quantity": stock}],
    }


class Command(BaseCommand):
    """
    General marketplace demo catalog. The maker/embedded products' prices are
    anchored to real Kampala electronics resellers (bbiri-centre.com,
    nerikoelectronics.com); the general products' prices are illustrative.
    """

    help = "Seed a general marketplace demo catalog (prices in UGX) for local UI development."

    def handle(self, *args, **options):
        with transaction.atomic():
            # Demo data only — clear anything from a previous seed/testing pass
            # so reruns don't leave stale products/categories behind.
            Order.objects.all().delete()
            # Remove image files too, or every rerun leaves orphans in MEDIA_ROOT.
            for product_image in ProductImage.objects.all():
                product_image.image.delete(save=False)
            for category in Category.objects.exclude(image=""):
                category.image.delete(save=False)
            Product.objects.all().delete()
            Category.objects.all().delete()
            Brand.objects.all().delete()

            dept = {}
            for position, (slug, name) in enumerate(DEPARTMENTS):
                dept[slug] = self._category(slug, name, position=position)

            # The original maker catalog lives under Electronics.
            electronics = dept["electronics"]
            boards = self._category("development-boards", "Development Boards", parent=electronics, position=0)
            sensors = self._category("sensors-modules", "Sensors & Modules", parent=electronics, position=1)
            comms = self._category("communication-modules", "Communication Modules", parent=electronics, position=2)
            tools = self._category("components-tools", "Components & Tools", parent=electronics, position=3)

            raspberry_pi, _ = Brand.objects.get_or_create(slug="raspberry-pi", defaults={"name": "Raspberry Pi"})
            arduino, _ = Brand.objects.get_or_create(slug="arduino", defaults={"name": "Arduino"})
            espressif, _ = Brand.objects.get_or_create(slug="espressif", defaults={"name": "Espressif"})
            kingston, _ = Brand.objects.get_or_create(slug="kingston", defaults={"name": "Kingston"})
            jbl, _ = Brand.objects.get_or_create(slug="jbl", defaults={"name": "JBL"})
            philips, _ = Brand.objects.get_or_create(slug="philips", defaults={"name": "Philips"})

            demo_products = [
                {
                    "category": boards,
                    "brand": raspberry_pi,
                    "name": "Raspberry Pi 4 Model B",
                    "slug": "raspberry-pi-4-model-b",
                    "description": "64-bit quad-core 1.5GHz, dual micro-HDMI (4K@60Hz), Gigabit Ethernet, WiFi + Bluetooth 5.0.",
                    "price": 420000,
                    "is_featured": True,
                    "variants": [
                        {"sku": "RPI4-2GB", "attributes": {"ram": "2GB"}, "stock_quantity": 10},
                        {"sku": "RPI4-4GB", "attributes": {"ram": "4GB"}, "price_override_cents": 490000, "stock_quantity": 8},
                        {"sku": "RPI4-8GB", "attributes": {"ram": "8GB"}, "price_override_cents": 580000, "stock_quantity": 5},
                    ],
                },
                {
                    "category": boards,
                    "brand": raspberry_pi,
                    "name": "Raspberry Pi 5",
                    "slug": "raspberry-pi-5",
                    "description": "2.4GHz quad-core Cortex-A76, PCIe 2.0, dual 4Kp60 HDMI, faster GPIO and I/O throughout.",
                    "price": 650000,
                    "is_featured": True,
                    "variants": [
                        {"sku": "RPI5-4GB", "attributes": {"ram": "4GB"}, "stock_quantity": 6},
                        {"sku": "RPI5-8GB", "attributes": {"ram": "8GB"}, "price_override_cents": 820000, "stock_quantity": 4},
                    ],
                },
                {
                    "category": boards,
                    "brand": arduino,
                    "name": "Arduino Uno R3",
                    "slug": "arduino-uno-r3",
                    "description": "ATmega328P microcontroller board, 14 digital I/O pins, USB-powered, the classic starter board.",
                    "price": 55000,
                    "is_featured": True,
                    "variants": [
                        {"sku": "ARD-UNO-R3", "attributes": {}, "stock_quantity": 30},
                    ],
                },
                {
                    "category": boards,
                    "brand": espressif,
                    "name": "ESP32 Dev Board",
                    "slug": "esp32-dev-board",
                    "description": "Dual-core WiFi + Bluetooth microcontroller module, ideal for IoT projects.",
                    "price": 60000,
                    "variants": [
                        {"sku": "ESP32-DEVKIT", "attributes": {}, "stock_quantity": 25},
                    ],
                },
                {
                    "category": sensors,
                    "name": "DHT22 Temperature & Humidity Sensor",
                    "slug": "dht22-temperature-humidity-sensor",
                    "description": "Digital sensor with capacitive humidity and thermistor for accurate readings.",
                    "price": 25000,
                    "variants": [
                        {"sku": "DHT22", "attributes": {}, "stock_quantity": 40},
                    ],
                },
                {
                    "category": sensors,
                    "name": "HC-SR04 Ultrasonic Distance Sensor",
                    "slug": "hc-sr04-ultrasonic-sensor",
                    "description": "Non-contact distance measurement from 2cm to 400cm.",
                    "price": 15000,
                    "variants": [
                        {"sku": "HCSR04", "attributes": {}, "stock_quantity": 50},
                    ],
                },
                {
                    "category": sensors,
                    "name": "HC-SR501 PIR Motion Sensor",
                    "slug": "hc-sr501-pir-motion-sensor",
                    "description": "Passive infrared motion sensor with adjustable sensitivity and delay.",
                    "price": 18000,
                    "variants": [
                        {"sku": "HCSR501", "attributes": {}, "stock_quantity": 35},
                    ],
                },
                {
                    "category": comms,
                    "name": "SIM800L GSM/GPRS Module",
                    "slug": "sim800l-gsm-gprs-module",
                    "description": "Quad-band GSM/GPRS module for SMS, calls, and mobile data connectivity.",
                    "price": 45000,
                    "variants": [
                        {"sku": "SIM800L", "attributes": {}, "stock_quantity": 15},
                    ],
                },
                {
                    "category": comms,
                    "name": "NEO-6M GPS Module",
                    "slug": "neo-6m-gps-module",
                    "description": "u-blox NEO-6M GPS receiver module with external antenna.",
                    "price": 35000,
                    "variants": [
                        {"sku": "NEO6M", "attributes": {}, "stock_quantity": 20},
                    ],
                },
                {
                    "category": comms,
                    "name": "HC-05 Bluetooth Module",
                    "slug": "hc-05-bluetooth-module",
                    "description": "Serial Bluetooth module for wireless UART communication.",
                    "price": 20000,
                    "variants": [
                        {"sku": "HC05", "attributes": {}, "stock_quantity": 30},
                    ],
                },
                {
                    "category": tools,
                    "name": "Breadboard MB102",
                    "slug": "breadboard-mb102",
                    "description": "Solderless prototyping breadboard for circuit building.",
                    "price": 8000,
                    "variants": [
                        {"sku": "MB102-400", "attributes": {"points": "400"}, "stock_quantity": 30},
                        {"sku": "MB102-830", "attributes": {"points": "830"}, "price_override_cents": 15000, "stock_quantity": 20},
                    ],
                },
                {
                    "category": tools,
                    "name": "Jumper Wire Set (40pcs)",
                    "slug": "jumper-wire-set-40pcs",
                    "description": "Breadboard jumper wires for prototyping, sold in packs of 40.",
                    "price": 8000,
                    "variants": [
                        {"sku": "JMP-MM", "attributes": {"type": "male-to-male"}, "stock_quantity": 40},
                        {"sku": "JMP-MF", "attributes": {"type": "male-to-female"}, "stock_quantity": 40},
                        {"sku": "JMP-FF", "attributes": {"type": "female-to-female"}, "stock_quantity": 40},
                    ],
                },
                {
                    "category": tools,
                    "name": "L298N Motor Driver Module",
                    "slug": "l298n-motor-driver-module",
                    "description": "Dual H-bridge motor driver for controlling DC and stepper motors.",
                    "price": 30000,
                    "variants": [
                        {"sku": "L298N", "attributes": {}, "stock_quantity": 20},
                    ],
                },
            ]

            phones, computing = dept["phones-tablets"], dept["computing"]
            fashion, home = dept["fashion"], dept["home-kitchen"]
            beauty, market, sports = dept["health-beauty"], dept["supermarket"], dept["sports-fitness"]
            demo_products += [
                item(phones, "Android Smartphone 6.6\" 128GB", "android-smartphone-128gb", 650000,
                     "6.6-inch HD+ display, 128GB storage, 4GB RAM, 50MP main camera, 5000mAh battery, dual SIM.",
                     "PHN-A128", compare_at=750000, featured=True,
                     variants=[
                         {"sku": "PHN-A128", "attributes": {"colour": "Black"}, "stock_quantity": 18},
                         {"sku": "PHN-A128-BL", "attributes": {"colour": "Blue"}, "stock_quantity": 9},
                     ]),
                item(phones, "10-inch Android Tablet 64GB", "android-tablet-10-inch", 480000,
                     "10.1-inch IPS screen, 64GB storage, WiFi + 4G, keyboard cover included.", "TAB-10-64",
                     compare_at=560000),
                item(phones, "Wireless Bluetooth Earbuds", "wireless-earbuds", 95000,
                     "True wireless earbuds with charging case, touch controls, and up to 20 hours total playtime.",
                     "EARBUDS-WH", compare_at=120000),
                item(phones, "20,000mAh Power Bank", "power-bank-20000mah", 85000,
                     "Dual USB-A + USB-C fast-charging power bank, charges a phone up to 4 times.", "PWB-20K", stock=4),
                item(computing, "14\" Laptop, Core i5, 8GB RAM, 256GB SSD", "laptop-14-inch-core-i5", 1850000,
                     "Slim 14-inch full HD laptop with Intel Core i5, 8GB RAM, 256GB SSD, and Windows 11.", "LTP-14-I5",
                     compare_at=2100000, featured=True, stock=6),
                item(computing, "Wireless Optical Mouse", "wireless-mouse", 35000,
                     "Ergonomic 2.4GHz wireless mouse with USB nano receiver and adjustable DPI.", "MSE-WL"),
                item(computing, "Kingston DataTraveler 64GB USB Flash Drive", "kingston-datatraveler-64gb", 30000,
                     "USB 3.2 flash drive with key ring loop, fast transfers for documents, photos, and video.",
                     "KDT-64", brand=kingston),
                item(electronics, "43\" Full HD Smart TV", "smart-tv-43-inch", 1250000,
                     "43-inch full HD LED smart TV with built-in WiFi, streaming apps, and 2 HDMI ports.", "TV-43-FHD",
                     compare_at=1450000, featured=True, stock=5),
                item(electronics, "JBL Charge Portable Bluetooth Speaker", "jbl-charge-bluetooth-speaker", 520000,
                     "Waterproof portable speaker with bold sound, 20-hour battery, and a built-in power bank.",
                     "JBL-CHG", brand=jbl),
                item(fashion, "Men's Running Sneakers", "mens-running-sneakers", 145000,
                     "Lightweight breathable mesh running shoes with cushioned sole.", "SNK-42", compare_at=180000,
                     featured=True,
                     variants=[{"sku": f"SNK-{size}", "attributes": {"size": str(size)}, "stock_quantity": 8}
                               for size in range(40, 45)]),
                item(fashion, "Cotton Crew-Neck T-Shirt", "cotton-crew-neck-t-shirt", 35000,
                     "100% cotton everyday t-shirt, soft and breathable.", "TEE-M",
                     variants=[{"sku": f"TEE-{size}", "attributes": {"size": size}, "stock_quantity": 20}
                               for size in ["S", "M", "L", "XL"]]),
                item(fashion, "Leather Shoulder Bag", "leather-shoulder-bag", 160000,
                     "Handcrafted genuine leather shoulder bag with adjustable strap.", "BAG-LTH", stock=3),
                item(fashion, "Stainless Steel Wrist Watch", "stainless-steel-wrist-watch", 120000,
                     "Classic analog quartz watch with stainless steel strap, water resistant.", "WTC-SS",
                     compare_at=150000),
                item(home, "1.7L Electric Kettle", "electric-kettle-1-7l", 65000,
                     "Cordless 1.7-litre kettle, 2200W rapid boil, automatic shut-off.", "KTL-17", compare_at=80000),
                item(home, "Countertop Blender 1.5L", "countertop-blender-1-5l", 140000,
                     "1.5-litre glass jar blender with 3 speeds and pulse, for juices and smoothies.", "BLD-15"),
                item(home, "Non-Stick Frying Pan 28cm", "non-stick-frying-pan-28cm", 55000,
                     "28cm non-stick frying pan, suitable for gas and electric stoves.", "PAN-28"),
                item(home, "16-inch Standing Fan", "standing-fan-16-inch", 160000,
                     "Oscillating standing fan with 3 speeds and adjustable height.", "FAN-16", compare_at=190000),
                item(beauty, "Philips Hair Clipper", "philips-hair-clipper", 75000,
                     "Cordless rechargeable hair clipper with adjustable length combs.", "PHL-CLP", brand=philips,
                     compare_at=95000),
                item(beauty, "Eau de Parfum 100ml", "eau-de-parfum-100ml", 90000,
                     "Long-lasting floral eau de parfum in a 100ml gift box.", "PRF-100"),
                item(market, "Basmati Rice 5kg", "basmati-rice-5kg", 32000,
                     "Premium long-grain basmati rice, 5kg bag.", "RICE-5KG", stock=60),
                item(market, "Peanut Cooking Oil 1L", "peanut-cooking-oil-1l", 12000,
                     "Pure peanut cooking oil, 1 litre bottle.", "OIL-PNT-1L", compare_at=14000, stock=80),
                item(sports, "Yoga Mat 6mm", "yoga-mat-6mm", 50000,
                     "Non-slip 6mm exercise mat with carry strap.", "YOGA-6",
                     variants=[{"sku": f"YOGA-6-{c[:2].upper()}", "attributes": {"colour": c}, "stock_quantity": 10}
                               for c in ["Purple", "Blue", "Green"]]),
                item(sports, "Vinyl Dumbbells Set", "vinyl-dumbbells-set", 220000,
                     "Set of vinyl-coated dumbbells in assorted weights for home workouts.", "DMB-SET",
                     compare_at=260000),
            ]

            variants_by_sku = {}
            for data in demo_products:
                variants = data.pop("variants")
                product = Product.objects.create(**data)
                for variant in variants:
                    variants_by_sku[variant["sku"]] = ProductVariant.objects.create(product=product, **variant)
                self._attach_demo_image(product)

            self._seed_demo_orders(variants_by_sku)

        self.stdout.write(self.style.SUCCESS(f"Seeded general marketplace demo catalog: {Product.objects.count()} products (UGX)."))

    def _category(self, slug, name, *, parent=None, position=0):
        category = Category.objects.create(slug=slug, name=name, parent=parent, position=position)
        path = DEMO_IMAGES_DIR / f"category-{slug}.jpg"
        if path.exists():
            with path.open("rb") as f:
                category.image.save(path.name, File(f), save=True)
        return category

    def _attach_demo_image(self, product):
        path = DEMO_IMAGES_DIR / f"{product.slug}.jpg"
        if not path.exists():
            return
        with path.open("rb") as f:
            ProductImage.objects.create(product=product, image=File(f, name=path.name), alt_text=product.name)

    def _seed_demo_orders(self, variants_by_sku):
        """A handful of paid orders so the best_sellers endpoint has data to rank."""
        User = get_user_model()
        demo_user, _ = User.objects.get_or_create(
            email="demo.customer@example.com",
            defaults={"username": "demo.customer@example.com", "first_name": "Demo", "last_name": "Customer"},
        )

        for sku, quantity in DEMO_SALES:
            variant = variants_by_sku[sku]
            unit_price = variant.price_override_cents or variant.product.price
            order = Order.objects.create(
                user=demo_user,
                status=Order.Status.PAID,
                total_cents=unit_price * quantity,
                currency=variant.product.currency,
                shipping_address=DEMO_SHIPPING_ADDRESS,
            )
            OrderItem.objects.create(
                order=order, variant=variant, quantity=quantity, unit_price=unit_price
            )
