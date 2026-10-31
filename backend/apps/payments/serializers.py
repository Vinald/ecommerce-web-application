from rest_framework import serializers

from .models import Payment


class StartPaymentSerializer(serializers.Serializer):
    order_id = serializers.UUIDField()
    method = serializers.ChoiceField(choices=[m for m in Payment.Method.choices if m[0] != Payment.Method.CASH])
    phone_number = serializers.CharField(required=False, allow_blank=True, max_length=20)
    network = serializers.ChoiceField(choices=Payment.Network.choices, required=False, allow_blank=True)


class PaymentSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = Payment
        fields = ["method", "status", "network", "failure_reason"]
