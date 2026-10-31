from django.urls import path

from . import views

urlpatterns = [
    path("summary/", views.summary, name="dashboard-summary"),
    path("orders/", views.StaffOrderListView.as_view(), name="dashboard-orders"),
    path("orders/<uuid:pk>/", views.StaffOrderDetailView.as_view(), name="dashboard-order"),
    path("orders/<uuid:pk>/mark-paid/", views.mark_order_paid, name="dashboard-order-mark-paid"),
]
