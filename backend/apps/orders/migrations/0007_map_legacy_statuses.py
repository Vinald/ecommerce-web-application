from django.db import migrations
from django.db.models import F

# Old single status -> (fulfilment status, payment status).
LEGACY = {
    "pending": ("pending", "unpaid"),
    "paid": ("confirmed", "paid"),
    "fulfilled": ("delivered", "paid"),
    "cancelled": ("cancelled", "unpaid"),
    "refunded": ("cancelled", "refunded"),
}


def forwards(apps, schema_editor):
    Order = apps.get_model("orders", "Order")
    for old, (status, payment_status) in LEGACY.items():
        Order.objects.filter(status=old).update(status=status, payment_status=payment_status)
    # Existing orders had no delivery fee, so their subtotal is the total.
    Order.objects.update(subtotal_cents=F("total_cents"))
    Order.objects.filter(channel="pos").update(delivery_method="in_store")


def backwards(apps, schema_editor):
    Order = apps.get_model("orders", "Order")
    Order.objects.filter(status="delivered").update(status="fulfilled")
    Order.objects.filter(status="cancelled", payment_status="refunded").update(status="refunded")
    Order.objects.filter(status__in=["confirmed", "packed", "out_for_delivery", "ready_for_pickup"]).update(status="paid")


class Migration(migrations.Migration):
    dependencies = [("orders", "0006_delivery_payment_status_and_events")]

    operations = [migrations.RunPython(forwards, backwards)]
