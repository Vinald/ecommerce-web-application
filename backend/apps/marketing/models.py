from django.db import models

from apps.core.models import TimeStampedModel


class NewsletterSubscriber(TimeStampedModel):
    email = models.EmailField(unique=True)

    def __str__(self):
        return self.email


class ContactMessage(TimeStampedModel):
    class Topic(models.TextChoices):
        ORDER = "order", "Order question"
        DELIVERY = "delivery", "Delivery"
        RETURNS = "returns", "Returns & refunds"
        PRODUCT = "product", "Product question"
        OTHER = "other", "Something else"

    topic = models.CharField(max_length=20, choices=Topic.choices, default=Topic.OTHER)
    name = models.CharField(max_length=120)
    email = models.EmailField()
    phone = models.CharField(max_length=32, blank=True)
    order_reference = models.CharField(max_length=40, blank=True)
    message = models.TextField(max_length=4000)

    def __str__(self):
        return f"{self.name} <{self.email}>"
