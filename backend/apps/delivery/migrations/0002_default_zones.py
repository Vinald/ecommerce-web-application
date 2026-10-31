from django.db import migrations

# Starter zones so checkout works out of the box. Fees are placeholders:
# edit or replace them in the admin (Delivery > Delivery zones).
DEFAULT_ZONES = [
    ("Central Kampala", "Kampala Central, Nakawa, Makindye, Rubaga, Kawempe", 5000, 1, 1),
    ("Greater Kampala", "Entebbe, Wakiso, Mukono, Kira, Nansana", 10000, 1, 2),
    ("Upcountry", "Other towns across Uganda, via courier", 20000, 2, 5),
]


def forwards(apps, schema_editor):
    DeliveryZone = apps.get_model("delivery", "DeliveryZone")
    if DeliveryZone.objects.exists():
        return
    for position, (name, description, fee, eta_min, eta_max) in enumerate(DEFAULT_ZONES):
        DeliveryZone.objects.create(
            name=name, description=description, fee=fee, eta_min_days=eta_min, eta_max_days=eta_max, position=position
        )


class Migration(migrations.Migration):
    dependencies = [("delivery", "0001_initial")]

    operations = [migrations.RunPython(forwards, migrations.RunPython.noop)]
