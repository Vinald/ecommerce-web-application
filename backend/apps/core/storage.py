from django.conf import settings
from django.core.files.storage import default_storage, storages


def private_storage():
    """
    Where customers' own files go (return photos). On S3 that's a private prefix
    served through links that expire after an hour (STORAGES["private"]); on the
    server's disk it's the normal media folder, with unguessable file names.
    """
    return storages["private"] if "private" in settings.STORAGES else default_storage
