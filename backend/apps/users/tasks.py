from celery import shared_task
from django.conf import settings
from django.core.mail import send_mail


@shared_task
def send_password_reset_email(user_id: str, uid: str, token: str) -> None:
    """Fire-and-forget so the request doesn't block on SMTP/SES latency."""
    from .models import User

    user = User.objects.get(pk=user_id)
    reset_url = f"{settings.FRONTEND_URL}/reset-password?uid={uid}&token={token}"
    send_mail(
        subject="Reset your password",
        message=f"Use this link to reset your password:\n\n{reset_url}\n\nIf you didn't request this, ignore this email.",
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[user.email],
    )
