from django.db import migrations


def forwards(apps, schema_editor):
    Payment = apps.get_model("payments", "Payment")
    # POS sales stored the method in `provider` ("cash" / "card").
    Payment.objects.filter(provider="cash").update(method="cash", provider="pos")
    Payment.objects.filter(provider="card").update(method="card", provider="pos")
    Payment.objects.filter(provider="stripe").update(method="card")


class Migration(migrations.Migration):
    dependencies = [("payments", "0002_payment_methods_mobile_money")]

    operations = [migrations.RunPython(forwards, migrations.RunPython.noop)]
