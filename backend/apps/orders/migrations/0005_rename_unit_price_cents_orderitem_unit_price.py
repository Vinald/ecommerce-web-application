from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [
        ("orders", "0004_order_channel"),
    ]

    operations = [
        migrations.RenameField(
            model_name="orderitem",
            old_name="unit_price_cents",
            new_name="unit_price",
        ),
    ]
