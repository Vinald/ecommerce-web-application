from pathlib import Path

from django.contrib.auth import get_user_model
from django.core.files import File
from django.core.management.base import BaseCommand
from django.db import transaction

from apps.catalog.models import Brand, Category, Product, ProductImage, ProductVariant
from apps.orders.models import Order, OrderItem

# Product photos keyed by product slug (credits: demo_images/CREDITS.md).
# Products without a file here fall back to the frontend's placeholder tile.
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
    ("RPI4-4GB", 5),
    ("RPI4-4GB", 3),
    ("ARD-UNO-R3", 8),
    ("DHT22", 6),
    ("ESP32-DEVKIT", 4),
    ("MB102-830", 10),
    ("HCSR04", 2),
]


class Command(BaseCommand):
    """
    Prices anchored to real Kampala electronics resellers (bbiri-centre.com,
    nerikoelectronics.com) — e.g. Pi 4 4GB and Pi 5 8GB match listed prices.
    """

    help = "Seed an embedded-systems electronics catalog (prices in UGX) for local UI development."

    def handle(self, *args, **options):
        with transaction.atomic():
            # Demo data only — clear anything from a previous seed/testing pass
            # so reruns don't leave stale products/categories behind.
            Order.objects.all().delete()
            # Remove image files too, or every rerun leaves orphans in MEDIA_ROOT.
            for product_image in ProductImage.objects.all():
                product_image.image.delete(save=False)
            Product.objects.all().delete()
            Category.objects.all().delete()
            Brand.objects.all().delete()

            boards, _ = Category.objects.get_or_create(slug="development-boards", defaults={"name": "Development Boards"})
            sensors, _ = Category.objects.get_or_create(slug="sensors-modules", defaults={"name": "Sensors & Modules"})
            comms, _ = Category.objects.get_or_create(slug="communication-modules", defaults={"name": "Communication Modules"})
            tools, _ = Category.objects.get_or_create(slug="components-tools", defaults={"name": "Components & Tools"})

            raspberry_pi, _ = Brand.objects.get_or_create(slug="raspberry-pi", defaults={"name": "Raspberry Pi"})
            arduino, _ = Brand.objects.get_or_create(slug="arduino", defaults={"name": "Arduino"})
            espressif, _ = Brand.objects.get_or_create(slug="espressif", defaults={"name": "Espressif"})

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

            variants_by_sku = {}
            for data in demo_products:
                variants = data.pop("variants")
                product = Product.objects.create(**data)
                for variant in variants:
                    variants_by_sku[variant["sku"]] = ProductVariant.objects.create(product=product, **variant)
                self._attach_demo_image(product)

            self._seed_demo_orders(variants_by_sku)

        self.stdout.write(self.style.SUCCESS("Seeded embedded-systems electronics demo catalog (UGX)."))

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
