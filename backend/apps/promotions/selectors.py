from django.db.models import Prefetch

from .models import FlashSale


def live_flash_sales_prefetch():
    """Prefetch for Product querysets; ProductSerializer reads `product.live_flash_sales`.

    A function, not a constant, so "now" is evaluated per request.
    """
    return Prefetch("flash_sales", queryset=FlashSale.objects.live(), to_attr="live_flash_sales")
