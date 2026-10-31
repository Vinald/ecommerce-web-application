"""Voucher rules, shared by the checkout preview and order creation."""

from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from .models import Voucher, VoucherRedemption


def _error(message):
    return serializers.ValidationError({"voucher_code": message})


def check_voucher(code: str, user, subtotal: int, *, lock: bool = False) -> tuple[Voucher, int]:
    """Return (voucher, discount in UGX) or raise ValidationError explaining why it can't be used."""
    queryset = Voucher.objects.select_for_update() if lock else Voucher.objects
    voucher = queryset.filter(code=code.strip().upper(), is_active=True).first()
    now = timezone.now()
    if voucher is None or (voucher.starts_at and voucher.starts_at > now):
        raise _error("That voucher code isn't valid.")
    if voucher.ends_at and voucher.ends_at < now:
        raise _error("That voucher has expired.")
    if voucher.usage_limit is not None and voucher.times_used >= voucher.usage_limit:
        raise _error("That voucher has been fully used.")
    if VoucherRedemption.objects.filter(voucher=voucher, user=user).count() >= voucher.per_customer_limit:
        raise _error("You've already used this voucher.")
    if subtotal < voucher.min_subtotal:
        raise _error(f"Spend at least UGX {voucher.min_subtotal:,} to use this voucher.")

    if voucher.kind == Voucher.Kind.PERCENT:
        discount = subtotal * min(voucher.value, 100) // 100
        if voucher.max_discount:
            discount = min(discount, voucher.max_discount)
    else:
        discount = voucher.value
    return voucher, min(discount, subtotal)  # never more than the items cost


def redeem(voucher: Voucher, order, discount: int) -> None:
    """Record the use. Call inside the order's transaction, with the voucher row locked (check_voucher(lock=True))."""
    VoucherRedemption.objects.create(voucher=voucher, order=order, user=order.user, amount=discount)
    Voucher.objects.filter(pk=voucher.pk).update(times_used=voucher.times_used + 1)


def release(order) -> None:
    """Give the voucher use back when an order is cancelled."""
    with transaction.atomic():
        redemption = VoucherRedemption.objects.select_for_update().filter(order=order).first()
        if redemption is None:
            return
        voucher = Voucher.objects.select_for_update().get(pk=redemption.voucher_id)
        voucher.times_used = max(0, voucher.times_used - 1)
        voucher.save(update_fields=["times_used", "updated_at"])
        redemption.delete()
