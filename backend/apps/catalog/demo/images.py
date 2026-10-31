"""
Demo photo lookup and storage.

Two sources, both optional:
- Curated photos committed in apps/catalog/demo_images/ (credits in CREDITS.md).
- Extra photos listed in demo_images/manifest.json, downloaded on demand by
  `manage.py fetch_demo_images` into demo_images/downloaded/ (gitignored).

Each file is copied into media storage once, under MEDIA_PREFIX, and shared
by every product that uses it, so 1,000 products don't mean 1,000 copies.
`seed_demo --clear` removes that whole folder.
"""

import json
from pathlib import Path

from django.core.files import File
from django.core.files.storage import default_storage

DEMO_IMAGES_DIR = Path(__file__).resolve().parents[1] / "demo_images"
DOWNLOADED_DIR = DEMO_IMAGES_DIR / "downloaded"
MANIFEST_PATH = DEMO_IMAGES_DIR / "manifest.json"
MEDIA_PREFIX = "demo"

# Photo groups used by the generator templates -> committed curated files.
CURATED_GROUPS = {
    "smartphone": ["android-smartphone-128gb.jpg"],
    "tablet": ["android-tablet-10-inch.jpg"],
    "earbuds": ["wireless-earbuds.jpg"],
    "laptop": ["laptop-14-inch-core-i5.jpg"],
    "mouse": ["wireless-mouse.jpg"],
    "flashdrive": ["kingston-datatraveler-64gb.jpg"],
    "tv": ["smart-tv-43-inch.jpg"],
    "speaker": ["jbl-charge-bluetooth-speaker.jpg"],
    "sneakers": ["mens-running-sneakers.jpg"],
    "tshirt": ["cotton-crew-neck-t-shirt.jpg"],
    "bag": ["leather-shoulder-bag.jpg"],
    "watch": ["stainless-steel-wrist-watch.jpg"],
    "kettle": ["electric-kettle-1-7l.jpg"],
    "blender": ["countertop-blender-1-5l.jpg"],
    "pan": ["non-stick-frying-pan-28cm.jpg"],
    "fan": ["standing-fan-16-inch.jpg"],
    "clipper": ["philips-hair-clipper.jpg"],
    "perfume": ["eau-de-parfum-100ml.jpg"],
    "rice": ["basmati-rice-5kg.jpg"],
    "oil": ["peanut-cooking-oil-1l.jpg"],
    "yogamat": ["yoga-mat-6mm.jpg"],
    "dumbbells": ["vinyl-dumbbells-set.jpg"],
    "devboard": ["raspberry-pi-4-model-b.jpg", "raspberry-pi-5.jpg", "arduino-uno-r3.jpg", "esp32-dev-board.jpg"],
    "sensor": ["dht22-temperature-humidity-sensor.jpg", "hc-sr04-ultrasonic-sensor.jpg"],
    "components": ["breadboard-mb102.jpg", "jumper-wire-set-40pcs.jpg"],
}


def load_manifest():
    if not MANIFEST_PATH.exists():
        return []
    return json.loads(MANIFEST_PATH.read_text())["images"]


def photos_for(group):
    """Local photo files for a group: curated first, then any downloaded extras."""
    paths = [DEMO_IMAGES_DIR / name for name in CURATED_GROUPS.get(group, [])]
    paths += [DOWNLOADED_DIR / entry["file"] for entry in load_manifest() if entry["group"] == group]
    return [p for p in paths if p.exists()]


class DemoMedia:
    """Copies each local demo photo into media storage once and reuses its stored name."""

    def __init__(self, enabled=True):
        self.enabled = enabled
        self._stored = {}

    def store(self, path):
        if not self.enabled or path is None or not path.exists():
            return None
        if path not in self._stored:
            with path.open("rb") as f:
                self._stored[path] = default_storage.save(f"{MEDIA_PREFIX}/{path.name}", File(f))
        return self._stored[path]


def delete_stored_demo_media():
    """Remove everything under MEDIA_PREFIX in media storage. Returns the number of files deleted."""
    try:
        _, files = default_storage.listdir(MEDIA_PREFIX)
    except FileNotFoundError:  # nothing seeded yet (local storage; S3 just lists nothing)
        return 0
    for name in files:
        default_storage.delete(f"{MEDIA_PREFIX}/{name}")
    return len(files)
