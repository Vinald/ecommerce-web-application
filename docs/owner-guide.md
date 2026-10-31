# Owner's guide: running Nald Store

This guide is for the people running the shop day to day. For installing and deploying, see the [README](../README.md); for settings, see [configuration](configuration.md).

## Signing in

- **Store dashboard:** sign in on the store with a staff account, then click **Dashboard** in the header (locally: http://localhost:8080/dashboard).
- **Django admin:** `/admin/` (locally: http://localhost:8080/admin/). Sign in with your **email**, not a username.
- **First admin account:** `make admin` (or `docker compose exec backend python manage.py createsuperuser`). Forgot the password? `make password EMAIL=you@example.com`.
- **Adding staff:** in the admin open **Users**, pick the person and tick **Staff status**. Staff can use the dashboard and the point of sale. Keep **Superuser** for owners.

Use the dashboard for daily work (orders, payments, returns, reports). Use the admin for setting things up: products, delivery zones, vouchers, flash sales, reviews and users.

## Daily routine

1. Open **Dashboard**. The overview shows today's sales, how many orders are waiting at each step, orders not yet paid, open returns and low stock.
2. Click **Work the queue** (or **Orders**, tab **Open**). Work from top to bottom:
   - **Pending:** call the customer on the number shown to confirm, then **Confirm**. Cash on delivery and pickup orders always start here.
   - **Confirmed:** pick the items (print the **Packing slip** from the order page), then **Mark packed**.
   - **Packed:** **Send out for delivery** (add the rider's name as a note) or **Ready for pickup**.
   - **Out for delivery / Ready for pickup:** once the customer has it, **Mark delivered**.
3. Each step adds to the order's timeline, and customers get an SMS at the key steps (once Africa's Talking is set up).

## Payments

| Method | What happens | What staff do |
|---|---|---|
| Mobile money (MTN, Airtel) | The customer approves a prompt on their phone; Flutterwave confirms it and the order is marked paid automatically. | Nothing, unless it failed (the customer can retry from their order page). |
| Card | Paid through Stripe at checkout; marked paid automatically. | Nothing. |
| Cash on delivery | The rider collects the amount shown on the packing slip. | **Mark paid** on the order when the money is in. |
| Pay at pickup | The customer pays at the pickup station. | **Mark paid** when they collect. |
| Bank transfer | The customer sees your bank details and the order reference. | Check your bank, then **Mark paid**. |

The **Awaiting payment** tab lists open orders that aren't paid yet. Cash on delivery and pay at pickup can be switched off in the settings (`PAYMENT_CASH_ON_DELIVERY`, `PAYMENT_PAY_AT_PICKUP`). Bank transfer only appears once your bank details (`BANK_TRANSFER_*`) are set, mobile money once Flutterwave keys are set, and card once Stripe keys are set.

## Returns and refunds

Customers can ask for a return from their order page within **7 days of delivery**. They choose the items, give a reason, and can add up to 3 photos.

On **Dashboard > Returns** (tab **Needs attention**):

1. **Approve** (tell them how to bring it back in the note; it's emailed) or **Reject** (explain why).
2. When the items arrive back, check them and click **Items received (restock)**. The stock goes back up.
3. Send the money yourself (mobile money, cash or the card dashboard), then **Record refund** with the amount. It defaults to the value of the returned items. A full refund marks the order as refunded.

## Products and stock

- **Add or edit products:** admin, **Catalog > Products**. Each product needs a category, a price in UGX and at least one variant (SKU and stock). Set **Compare at price** above the price to show it as a deal.
- **Restock:** admin, **Catalog > Product variants** is a stock list sorted lowest first. Edit the stock number in the list and **Save**. Filter by **Low** or **Out of stock**.
- **Low-stock email:** every morning at 07:00 the address in `ADMIN_EMAIL` gets a list of items at or below the threshold (default 5).
- **Reviews:** admin, **Catalog > Reviews**. Only customers who received the product can review. Change the status to hide a review.

## Delivery

- **Delivery zones** (admin, **Delivery > Delivery zones**): name, fee and estimated days, e.g. Central Kampala, Greater Kampala, Upcountry. The starting fees are placeholders, so set your real ones.
- **Pickup stations** (admin, **Delivery > Pickup stations**): address, opening hours, phone and fee.
- **Free delivery:** orders above `FREE_DELIVERY_THRESHOLD` (UGX) deliver free.

## Promotions

- **Vouchers** (admin, **Promotions > Vouchers**): a code, percent off (with an optional maximum discount) or a fixed amount, minimum spend, start and end dates, total uses and uses per customer. Customers enter the code at checkout. A cancelled order gives the use back.
- **Flash sales** (admin, **Promotions > Flash sales**): pick a product, a sale price below the normal price, start and end time and how many units are on sale. The homepage shows a countdown and "% sold"; the normal price returns automatically when the time is up or the units are gone.
- **Abandoned carts:** signed-in customers who leave items in their cart for 24 hours get one reminder email. Nothing to set up beyond email.

## In-store sales

**Point of sale** (`/pos`, linked from the dashboard): search or scan products, take cash or card, and email a receipt. In-store sales count in the reports under "In store".

## Reports

**Dashboard > Reports:** choose 7, 30 or 90 days, this month or your own dates. You see revenue, average order, discounts, refunds and cancellations, revenue by day, and breakdowns by category, payment method and online versus in store. **Download orders (CSV)** gives a spreadsheet of every order in the period.

## Emails and texts customers receive

| When | Email | SMS |
|---|---|---|
| Sign-up | Confirm your email | |
| Order placed | Confirmation | Yes |
| Confirmed, out for delivery, ready for pickup, delivered, cancelled | | Yes |
| Cart left for 24 hours | One reminder | |
| Return approved, rejected, received, refunded | Yes | |
| Password reset | Yes | |

Email needs `EMAIL_*` settings (for Gmail, an App Password). SMS needs Africa's Talking keys. Until they're set, messages are only written to the logs.

## Demo data

The demo products, orders and reviews are only for trying things out. `make seed` loads them; `make seed-clear` removes them before you add your real catalogue. Clearing never touches products, categories or orders you created yourself.
