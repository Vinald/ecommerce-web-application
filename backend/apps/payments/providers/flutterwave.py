"""
MTN Mobile Money and Airtel Money (Uganda) through Flutterwave.

Flow: we create a charge -> Flutterwave returns a page where the customer
confirms -> they approve the prompt on their phone -> Flutterwave calls our
webhook. We never trust the webhook body on its own: every success is
re-verified with Flutterwave's API (reference, amount, currency) before the
order is marked paid. The status endpoint does the same check as a fallback
when a webhook is missed.
"""

import re
import uuid

import requests
from django.conf import settings
from rest_framework import serializers

from ..models import Payment
from .base import PaymentProvider, complete_payment, fail_payment

TIMEOUT = 20

# Uganda mobile prefixes (after the leading 0 / 256).
MTN_PREFIXES = ("76", "77", "78", "79")
AIRTEL_PREFIXES = ("70", "74", "75")


def normalize_ug_phone(raw: str) -> str:
    """'0772 123 456', '+256772123456', '772123456' -> '256772123456'. Raises ValidationError if not a UG mobile."""
    digits = re.sub(r"\D", "", raw or "")
    if digits.startswith("256"):
        digits = digits[3:]
    elif digits.startswith("0"):
        digits = digits[1:]
    if len(digits) != 9 or not digits.startswith("7"):
        raise serializers.ValidationError({"phone_number": "Enter a Ugandan mobile number, e.g. 0772 123456."})
    return f"256{digits}"


def detect_network(phone: str) -> str | None:
    prefix = phone[3:5]
    if prefix in MTN_PREFIXES:
        return Payment.Network.MTN
    if prefix in AIRTEL_PREFIXES:
        return Payment.Network.AIRTEL
    return None


class FlutterwaveError(Exception):
    pass


def _request(method, path, **kwargs):
    response = requests.request(
        method,
        f"{settings.FLUTTERWAVE_BASE_URL}{path}",
        headers={"Authorization": f"Bearer {settings.FLUTTERWAVE_SECRET_KEY}"},
        timeout=TIMEOUT,
        **kwargs,
    )
    try:
        body = response.json()
    except ValueError as exc:
        raise FlutterwaveError(f"Unexpected response ({response.status_code})") from exc
    if response.status_code >= 400 or body.get("status") != "success":
        raise FlutterwaveError(body.get("message") or f"Request failed ({response.status_code})")
    return body


class FlutterwaveMobileMoney(PaymentProvider):
    method = Payment.Method.MOBILE_MONEY
    provider_name = "flutterwave"
    label = "Mobile money"
    description = "MTN MoMo or Airtel Money. Approve the prompt on your phone."

    def is_configured(self):
        return bool(settings.FLUTTERWAVE_SECRET_KEY)

    def start(self, order, payment, data):
        phone = normalize_ug_phone(data.get("phone_number", ""))
        network = data.get("network") or detect_network(phone)
        if network not in Payment.Network.values:
            raise serializers.ValidationError({"network": "Choose MTN or Airtel."})

        # A fresh reference per attempt, so a retry never collides with an old charge.
        tx_ref = f"{order.id}-{uuid.uuid4().hex[:8]}"
        payment.provider_reference = tx_ref
        payment.phone_number, payment.network = phone, network
        payment.status, payment.failure_reason = Payment.Status.REQUIRES_ACTION, ""
        payment.save()

        try:
            body = _request(
                "POST",
                "/charges?type=mobile_money_uganda",
                json={
                    "tx_ref": tx_ref,
                    "amount": order.total_cents,
                    "currency": order.currency,
                    "email": order.user.email,
                    "phone_number": phone,
                    "network": network,
                    "fullname": order.user.get_full_name() or order.user.email,
                    "redirect_url": f"{settings.FRONTEND_URL}/orders/{order.id}?payment=return",
                },
            )
        except (FlutterwaveError, requests.RequestException) as exc:
            fail_payment(payment, f"Could not start mobile money payment: {exc}")
            raise serializers.ValidationError({"detail": "Mobile money is unavailable right now. Please try again."}) from exc

        authorization = (body.get("meta") or {}).get("authorization") or {}
        return {
            "status": "requires_action",
            "redirect_url": authorization.get("redirect"),
            "message": f"Approve the payment prompt on {network} {phone[3:]}.",
        }

    def refresh(self, payment):
        if payment.status != Payment.Status.REQUIRES_ACTION:
            return
        verify_and_complete(payment)


def verify_and_complete(payment: Payment) -> bool:
    """Ask Flutterwave for the transaction by our reference and complete the payment only if everything matches."""
    try:
        body = _request("GET", "/transactions/verify_by_reference", params={"tx_ref": payment.provider_reference})
    except (FlutterwaveError, requests.RequestException):
        return False  # unknown yet (e.g. customer hasn't approved); try again later

    data = body.get("data") or {}
    status = data.get("status")
    if status in ("failed", "cancelled"):
        fail_payment(payment, f"Mobile money payment {status}.")
        return False
    if status != "successful":
        return False
    if data.get("tx_ref") != payment.provider_reference:
        fail_payment(payment, "Reference mismatch from Flutterwave.")
        return False
    if data.get("currency") != payment.order.currency or int(float(data.get("amount", 0))) < payment.amount_cents:
        fail_payment(payment, f"Paid {data.get('amount')} {data.get('currency')}, expected {payment.amount_cents} {payment.order.currency}.")
        return False
    return complete_payment(payment, transaction_id=str(data.get("id", "")), note=f"Paid by {payment.network} mobile money")
