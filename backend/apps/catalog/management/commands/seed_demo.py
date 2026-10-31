from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.catalog.demo import generator
from apps.catalog.demo import seed as demo


class Command(BaseCommand):
    help = (
        "Seed demo store data (UGX), or remove it with --clear. Only rows created by this command are ever "
        "deleted; real products, categories, brands, and orders are left untouched."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--products",
            type=int,
            default=0,
            help=f"Also generate this many products on top of the curated set (up to {generator.available()}).",
        )
        parser.add_argument("--clear", action="store_true", help="Remove all demo data, then exit.")
        parser.add_argument("--no-images", action="store_true", help="Skip photos (faster; products show placeholders).")
        parser.add_argument("--force", action="store_true", help="Allow running when DEBUG is off, e.g. on a staging server.")
        parser.add_argument(
            "--adopt-legacy",
            action="store_true",
            help="Treat products/categories/brands from the pre-is_demo seed_demo (matched by slug) as demo data.",
        )

    def handle(self, *args, products, clear, no_images, force, adopt_legacy, **options):
        if not settings.DEBUG and not force:
            raise CommandError("DEBUG is off, so this looks like production. Re-run with --force if you really mean it.")
        if products < 0:
            raise CommandError("--products must be zero or more.")
        if products > generator.available():
            self.stdout.write(self.style.WARNING(f"Only {generator.available()} generated products are available; seeding that many."))

        with transaction.atomic():
            if adopt_legacy:
                self.stdout.write(f"Flagged {demo.adopt_legacy()} existing rows from an older seed as demo data.")
            removed = demo.clear()
        if any(vars(removed).values()):
            self.stdout.write(
                f"Removed previous demo data: {removed.products} products, {removed.categories} categories, "
                f"{removed.brands} brands, {removed.orders} orders, {removed.files} files."
            )
        if removed.deactivated:
            self.stdout.write(self.style.WARNING(
                f"{removed.deactivated} demo product(s) appear in real orders, so they were hidden (is_active=False) instead of deleted."
            ))
        if clear:
            self.stdout.write(self.style.SUCCESS("Demo data cleared."))
            return

        with transaction.atomic():
            result = demo.seed(extra_products=products, images=not no_images)
        if result.skipped:
            self.stdout.write(self.style.WARNING(f"Skipped {result.skipped} curated product(s) whose slug or SKU is used by a real product."))
        self.stdout.write(self.style.SUCCESS(
            f"Seeded {result.products} demo products ({result.variants} variants, {result.images} photos)"
            f", {result.orders} demo orders, {result.reviews} demo reviews, and {result.flash_sales} flash sales."
        ))
