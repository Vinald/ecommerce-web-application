import time
import urllib.request

from django.core.management.base import BaseCommand

from apps.catalog.demo.images import DOWNLOADED_DIR, load_manifest

# Wikimedia asks API/media clients to identify themselves.
USER_AGENT = "nald-store-demo-seed/1.0 (local development)"


class Command(BaseCommand):
    help = (
        "Download the extra demo photos listed in apps/catalog/demo_images/manifest.json into "
        "demo_images/downloaded/ (gitignored). Run before `seed_demo` for more varied product photos."
    )

    def handle(self, *args, **options):
        DOWNLOADED_DIR.mkdir(parents=True, exist_ok=True)
        entries = load_manifest()
        fetched = skipped = failed = 0
        for entry in entries:
            target = DOWNLOADED_DIR / entry["file"]
            if target.exists():
                skipped += 1
                continue
            try:
                request = urllib.request.Request(entry["url"], headers={"User-Agent": USER_AGENT})
                with urllib.request.urlopen(request, timeout=60) as response:
                    if not response.headers.get("Content-Type", "").startswith("image/"):
                        raise ValueError(f"not an image: {response.headers.get('Content-Type')}")
                    target.write_bytes(response.read())
                fetched += 1
                time.sleep(0.5)  # be polite to the image host
            except Exception as exc:  # keep going; seed_demo just uses fewer photos
                failed += 1
                self.stderr.write(f"  {entry['file']}: {exc}")
        self.stdout.write(self.style.SUCCESS(
            f"Demo photos: {fetched} downloaded, {skipped} already present, {failed} failed ({len(entries)} in manifest)."
        ))
