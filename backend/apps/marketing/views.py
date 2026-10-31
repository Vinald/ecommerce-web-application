from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.throttling import FormRateThrottle

from .models import NewsletterSubscriber
from .serializers import ContactMessageSerializer, NewsletterSubscriberSerializer
from .tasks import send_contact_notification


class NewsletterSubscribeView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [FormRateThrottle]  # public form: stop bots flooding it

    def post(self, request):
        serializer = NewsletterSubscriberSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        NewsletterSubscriber.objects.get_or_create(email=serializer.validated_data["email"])
        return Response({"detail": "Subscribed."}, status=status.HTTP_201_CREATED)


class ContactMessageCreateView(APIView):
    permission_classes = [permissions.AllowAny]
    throttle_classes = [FormRateThrottle]  # public form: stop bots flooding the owner's inbox

    def post(self, request):
        serializer = ContactMessageSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        contact = serializer.save()
        send_contact_notification.delay(str(contact.id))
        return Response({"detail": "Message sent."}, status=status.HTTP_201_CREATED)
