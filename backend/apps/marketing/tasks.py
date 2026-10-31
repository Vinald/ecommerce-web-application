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
    details = [f"From: {contact.name} <{contact.email}>"]
    if contact.phone:
        details.append(f"Phone: {contact.phone}")
    if contact.order_reference:
        details.append(f"Order: {contact.order_reference}")
    send_mail(
        subject=f"[{contact.get_topic_display()}] New message from {contact.name}",
        message="\n".join(details) + f"\n\n{contact.message}",
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[settings.ADMIN_EMAIL],
    )
