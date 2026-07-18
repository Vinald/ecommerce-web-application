from rest_framework import permissions, viewsets

from .models import Order
from .serializers import OrderSerializer
from .tasks import send_order_confirmation_email, sync_inventory_after_order


class OrderViewSet(viewsets.ModelViewSet):
    serializer_class = OrderSerializer
    permission_classes = [permissions.IsAuthenticated]
    http_method_names = ["get", "post", "head"]

    def get_queryset(self):
        return Order.objects.filter(user=self.request.user).prefetch_related("items")

    def perform_create(self, serializer):
        order = serializer.save(user=self.request.user)
        send_order_confirmation_email.delay(str(order.id))
        sync_inventory_after_order.delay(str(order.id))
