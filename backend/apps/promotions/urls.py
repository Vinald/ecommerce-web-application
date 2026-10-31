from django.urls import path

from .views import FlashSaleProductsView, check_voucher_view

urlpatterns = [
    path("vouchers/check/", check_voucher_view, name="voucher-check"),
    path("flash-sales/", FlashSaleProductsView.as_view(), name="flash-sales"),
]
