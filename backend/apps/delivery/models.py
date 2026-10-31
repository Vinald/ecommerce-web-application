from django.db import models

from apps.core.models import TimeStampedModel


class DeliveryZone(TimeStampedModel):
    """An area the store delivers to, with a flat delivery fee (e.g. Central Kampala)."""

    name = models.CharField(max_length=120)
    description = models.CharField(max_length=255, blank=True, help_text="Areas covered, shown at checkout.")
    fee = models.PositiveIntegerField(help_text="Delivery fee in UGX.")
    eta_min_days = models.PositiveSmallIntegerField(default=1)
    eta_max_days = models.PositiveSmallIntegerField(default=2)
    position = models.PositiveSmallIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["position", "fee"]

    def __str__(self):
        return f"{self.name} (UGX {self.fee:,})"


class PickupStation(TimeStampedModel):
    """A place customers collect orders from, Jumia-style."""

    name = models.CharField(max_length=120)
    address = models.CharField(max_length=255)
    city = models.CharField(max_length=120, default="Kampala")
    phone = models.CharField(max_length=32, blank=True)
    opening_hours = models.CharField(max_length=120, blank=True, help_text='e.g. "Mon-Sat 8am-7pm"')
    fee = models.PositiveIntegerField(default=0, help_text="Pickup fee in UGX (usually 0).")
    position = models.PositiveSmallIntegerField(default=0)
    is_active = models.BooleanField(default=True)
    # Rows created by `manage.py seed_demo`; `seed_demo --clear` removes only these.
    is_demo = models.BooleanField(default=False, editable=False)

    class Meta:
        ordering = ["position", "name"]

    def __str__(self):
        return f"{self.name}, {self.city}"
