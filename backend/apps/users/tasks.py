from celery import shared_task
from django.conf import settings


@shared_task
def send_password_reset_email(user_id: str, uid: str, token: str) -> None:
    """Fire-and-forget so the request doesn't block on SMTP/SES latency."""
    from .models import User

    user = User.objects.get(pk=user_id)
    reset_url = f"{settings.FRONTEND_URL}/reset-password?uid={uid}&token={token}"
    # plug in your email backend / templated email here
    print(f"Sending password reset link to {user.email}: {reset_url}")
