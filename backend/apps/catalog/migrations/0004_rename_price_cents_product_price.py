from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [
        ("catalog", "0003_brand_product_is_featured_product_brand"),
    ]

    operations = [
        migrations.RenameField(
            model_name="product",
            old_name="price_cents",
            new_name="price",
        ),
    ]
