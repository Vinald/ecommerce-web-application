from django.urls import path

from apps.returns.views import StaffReturnListView, update_return_status

from . import reports, views

urlpatterns = [
    path("summary/", views.summary, name="dashboard-summary"),
    path("orders/", views.StaffOrderListView.as_view(), name="dashboard-orders"),
    path("orders/<uuid:pk>/", views.StaffOrderDetailView.as_view(), name="dashboard-order"),
    path("orders/<uuid:pk>/mark-paid/", views.mark_order_paid, name="dashboard-order-mark-paid"),
    path("reports/sales/", reports.sales_report, name="dashboard-sales-report"),
    path("reports/orders.csv", reports.orders_csv, name="dashboard-orders-csv"),
    path("returns/", StaffReturnListView.as_view(), name="dashboard-returns"),
    path("returns/<uuid:pk>/status/", update_return_status, name="dashboard-return-status"),
]
