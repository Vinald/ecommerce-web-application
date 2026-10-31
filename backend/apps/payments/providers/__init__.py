from .base import PaymentProvider
from .flutterwave import FlutterwaveMobileMoney
from .offline import BankTransfer, CashOnDelivery, PayAtPickup
from .stripe_card import StripeCard

# Display order at checkout.
PROVIDERS: dict[str, PaymentProvider] = {
    p.method: p for p in (FlutterwaveMobileMoney(), CashOnDelivery(), PayAtPickup(), StripeCard(), BankTransfer())
}


def get_provider(method: str) -> PaymentProvider | None:
    return PROVIDERS.get(method)


def available_for(order) -> list[PaymentProvider]:
    return [p for p in PROVIDERS.values() if p.is_available_for(order)]
