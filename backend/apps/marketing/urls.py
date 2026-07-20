from django.urls import path

from .views import ContactMessageCreateView, NewsletterSubscribeView

urlpatterns = [
    path("subscribe/", NewsletterSubscribeView.as_view(), name="newsletter-subscribe"),
    path("contact/", ContactMessageCreateView.as_view(), name="contact-message"),
]
