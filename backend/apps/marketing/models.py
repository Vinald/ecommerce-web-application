from django.db import models

from apps.core.models import TimeStampedModel


class NewsletterSubscriber(TimeStampedModel):
    email = models.EmailField(unique=True)

    def __str__(self):
        return self.email
