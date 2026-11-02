"""USE_S3 storage settings, checked without touching AWS (URLs are built and signed locally)."""

import importlib
import os
from unittest.mock import patch

from django.core.files.storage import default_storage, storages
from django.test import override_settings

from apps.core.storage import private_storage


def s3_settings():
    env = {"USE_S3": "true", "AWS_STORAGE_BUCKET_NAME": "nald-media", "AWS_S3_REGION_NAME": "af-south-1",
           "AWS_S3_CUSTOM_DOMAIN": "media.example.com"}
    with patch.dict(os.environ, env):
        from config.settings import base

        importlib.reload(base)
        try:
            return {"STORAGES": base.STORAGES, "AWS_STORAGE_BUCKET_NAME": base.AWS_STORAGE_BUCKET_NAME,
                    "AWS_S3_REGION_NAME": base.AWS_S3_REGION_NAME, "AWS_DEFAULT_ACL": base.AWS_DEFAULT_ACL,
                    "AWS_S3_ACCESS_KEY_ID": "test", "AWS_S3_SECRET_ACCESS_KEY": "test"}
        finally:
            os.environ.pop("USE_S3")
            importlib.reload(base)


def test_without_s3_return_photos_use_the_normal_media_folder():
    assert private_storage() is default_storage


def test_on_s3_photos_are_public_but_return_photos_get_expiring_links():
    with override_settings(**s3_settings()):
        public = storages["default"].url("products/phone.jpg")
        private = private_storage().url("returns/abc.jpg")

    assert public == "https://media.example.com/products/phone.jpg"
    assert "nald-media" in private and "/private/returns/abc.jpg" in private
    assert "X-Amz-Signature=" in private and "X-Amz-Expires=3600" in private
    assert "media.example.com" not in private
