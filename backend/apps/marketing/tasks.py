from celery import shared_task
from django.conf import settings
from django.core.mail import send_mail


@shared_task
def send_contact_notification(contact_message_id: str) -> None:
    """Lets the shop owner know a contact form message came in. No-op if ADMIN_EMAIL isn't set."""
    if not settings.ADMIN_EMAIL:
        return

    from .models import ContactMessage

    contact = ContactMessage.objects.get(id=contact_message_id)
    send_mail(
        subject=f"New contact message from {contact.name}",
        message=f"From: {contact.name} <{contact.email}>\n\n{contact.message}",
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[settings.ADMIN_EMAIL],
    )
