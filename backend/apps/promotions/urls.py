from django.urls import path

from .views import check_voucher_view

urlpatterns = [path("vouchers/check/", check_voucher_view, name="voucher-check")]
