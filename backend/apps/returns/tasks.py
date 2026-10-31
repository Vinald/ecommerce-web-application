from celery import shared_task
from django.conf import settings
from django.core.mail import send_mail

MESSAGES = {
    "requested": "We've received your return request and will reply within 1 business day.",
    "approved": "Your return is approved. Bring the items, in their original packaging, to our shop or hand them "
    "to our rider. We'll refund you once we've checked them.",
    "rejected": "We're sorry, we can't accept this return.",
    "received": "We've received the returned items and are processing your refund.",
    "refunded": "Your refund has been sent.",
}


@shared_task
def send_return_update(request_id: int) -> None:
    from .models import ReturnRequest

    req = ReturnRequest.objects.select_related("order", "user").get(pk=request_id)
    ref = f"#{str(req.order_id)[:8]}"
    lines = [f"Hi {req.user.first_name or 'there'},", "", MESSAGES[req.status]]
    if req.status == "refunded" and req.refund_amount:
        lines.append(f"Amount: {req.order.currency} {req.refund_amount:,}")
    if req.staff_note:
        lines += ["", f"Note from us: {req.staff_note}"]
    lines += ["", f"Order: {settings.FRONTEND_URL}/orders/{req.order_id}", "", settings.BUSINESS_NAME]
    send_mail(
        subject=f"Return for order {ref}: {req.get_status_display()}",
        message="\n".join(lines),
        from_email=settings.DEFAULT_FROM_EMAIL,
        recipient_list=[req.user.email],
        fail_silently=True,
    )
