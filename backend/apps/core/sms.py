"""
Send SMS through Africa's Talking (https://africastalking.com), the common
gateway for Ugandan numbers. Without credentials, messages are only logged,
like the console email backend, so dev and tests never send anything.

Use username "sandbox" with a sandbox API key to test in Africa's Talking's
simulator without real delivery.
"""

import logging
import re

import requests
from django.conf import settings

logger = logging.getLogger(__name__)

LIVE_URL = "https://api.africastalking.com/version1/messaging"
SANDBOX_URL = "https://api.sandbox.africastalking.com/version1/messaging"


def to_ug_e164(raw: str) -> str | None:
    """'0772 123456' / '256772123456' / '+256 772 123456' -> '+256772123456'; None if not a Ugandan mobile."""
    digits = re.sub(r"\D", "", raw or "")
    if digits.startswith("256"):
        digits = digits[3:]
    elif digits.startswith("0"):
        digits = digits[1:]
    return f"+256{digits}" if len(digits) == 9 and digits.startswith("7") else None


def sms_configured() -> bool:
    return bool(settings.AFRICASTALKING_USERNAME and settings.AFRICASTALKING_API_KEY)


def send_sms(phone: str, message: str) -> bool:
    """Send one SMS. Returns True if handed to the gateway (or logged in dev). Never raises."""
    to = to_ug_e164(phone)
    if not to:
        logger.info("SMS skipped: %r is not a Ugandan mobile number", phone)
        return False
    if not sms_configured():
        logger.info("SMS (not sent, Africa's Talking not configured) to %s: %s", to, message)
        return True

    username = settings.AFRICASTALKING_USERNAME
    data = {"username": username, "to": to, "message": message}
    if settings.AFRICASTALKING_SENDER_ID:
        data["from"] = settings.AFRICASTALKING_SENDER_ID
    try:
        response = requests.post(
            SANDBOX_URL if username == "sandbox" else LIVE_URL,
            data=data,
            headers={"apiKey": settings.AFRICASTALKING_API_KEY, "Accept": "application/json"},
            timeout=15,
        )
        response.raise_for_status()
        recipients = response.json().get("SMSMessageData", {}).get("Recipients", [])
        ok = any(r.get("status") == "Success" for r in recipients)
        if not ok:
            logger.warning("SMS to %s not accepted: %s", to, recipients)
        return ok
    except (requests.RequestException, ValueError) as exc:
        logger.warning("SMS to %s failed: %s", to, exc)
        return False
