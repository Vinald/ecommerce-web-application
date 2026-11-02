from django.shortcuts import get_object_or_404
from rest_framework import generics, mixins, parsers, permissions, viewsets
from rest_framework.decorators import api_view, permission_classes
from rest_framework.response import Response

from apps.core.permissions import IsStaff
from .models import ReturnRequest
from .serializers import ReturnRequestSerializer, ReturnStatusSerializer, StaffReturnSerializer
from .services import transition_return

_PREFETCH = ("items__order_item__variant__product", "photos")


class ReturnRequestViewSet(mixins.CreateModelMixin, mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    """Customers: request a return and follow its progress. ?order=<id> filters to one order."""

    serializer_class = ReturnRequestSerializer
    permission_classes = [permissions.IsAuthenticated]
    parser_classes = [parsers.MultiPartParser, parsers.FormParser, parsers.JSONParser]

    def get_queryset(self):
        qs = ReturnRequest.objects.filter(user=self.request.user).prefetch_related(*_PREFETCH)
        order = self.request.query_params.get("order")
        return qs.filter(order_id=order) if order else qs


class StaffReturnListView(generics.ListAPIView):
    """Staff: every return, newest first. ?status=requested|approved|... or open (not finished)."""

    serializer_class = StaffReturnSerializer
    permission_classes = [IsStaff]

    def get_queryset(self):
        qs = ReturnRequest.objects.select_related("user", "order").prefetch_related(*_PREFETCH)
        status = self.request.query_params.get("status")
        if status == "open":
            qs = qs.exclude(status__in=[ReturnRequest.Status.REJECTED, ReturnRequest.Status.REFUNDED])
        elif status:
            qs = qs.filter(status=status)
        return qs


@api_view(["POST"])
@permission_classes([IsStaff])
def update_return_status(request, pk):
    req = get_object_or_404(ReturnRequest.objects.select_related("order", "user"), pk=pk)
    data = ReturnStatusSerializer(data=request.data)
    data.is_valid(raise_exception=True)
    transition_return(
        req,
        data.validated_data["status"],
        by=request.user,
        note=data.validated_data.get("note", ""),
        refund_amount=data.validated_data.get("refund_amount"),
    )
    return Response(StaffReturnSerializer(req, context={"request": request}).data)
