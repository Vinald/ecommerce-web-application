from rest_framework import serializers

from .models import NewsletterSubscriber


class NewsletterSubscriberSerializer(serializers.ModelSerializer):
    class Meta:
        model = NewsletterSubscriber
        fields = ["email"]
        # Resubscribing an existing email is a no-op success (see the view's
        # get_or_create), not a validation error.
        extra_kwargs = {"email": {"validators": []}}
