# API overview

The REST API lives under `/api/v1/`. Interactive docs with request and response schemas: `/api/docs/` (Swagger), and the raw OpenAPI schema at `/api/schema/`.

**Auth:** JWT. `POST /auth/token/` with email and password returns `access` and `refresh` tokens; send `Authorization: Bearer <access>`. Refresh with `POST /auth/token/refresh/`. **Staff** endpoints need a user with `is_staff` whose sign-in included a two-step login code (unless `STAFF_REQUIRE_TWO_FACTOR=false`); otherwise they return 403 with code `setup_two_factor` or `sign_in_again`. `GET /users/me/` reports this as `staff_access`. All amounts are whole **UGX**.

**Rate limits:** sign-in, registration, password reset and email verification: 20 per minute per IP. Contact form and review posting: 10 per hour.

## Accounts

| Method and path | Who | What |
|---|---|---|
| `POST /auth/register/` | anyone | Create an account (email, password, password_confirm, names); returns tokens and sends a confirmation email. |
| `POST /auth/token/`, `/auth/token/refresh/`, `/auth/token/verify/` | anyone | JWT sign-in, refresh, check. With two-step login on, sign-in returns `{two_factor_required, challenge}` instead of tokens. |
| `POST /auth/two-factor/` | anyone | Second step: `challenge` (valid 5 minutes) and `code` (authenticator or recovery code) → tokens. 5 wrong codes lock the account's code step for 15 minutes. |
| `POST /auth/google/` | anyone | Sign in or sign up with a Google ID token (asks for a code like `/auth/token/` when two-step login is on). |
| `POST /auth/password-reset/`, `/auth/password-reset/confirm/` | anyone | Email a reset link; set the new password. |
| `POST /auth/verify-email/` | anyone | Confirm an email with the token from the link. |
| `POST /auth/verify-email/resend/` | signed in | Send a new confirmation link. |
| `GET/PATCH /users/me/` | signed in | Profile (email and verification status are read-only). |
| `POST /users/me/password/` | signed in | Change password. |
| `POST /users/me/delete/` | signed in | Close the account (password-confirmed; orders are kept). |
| `POST/DELETE /users/me/google/` | signed in | Link or unlink Google sign-in. |
| `GET /users/me/two-factor/` | signed in | Two-step login status and recovery codes left. |
| `POST /users/me/two-factor/setup/`, `/enable/` | signed in | Get a secret and QR code; confirm with a code to turn it on (returns recovery codes and fresh tokens). |
| `POST /users/me/two-factor/disable/`, `/recovery-codes/` | signed in | Turn it off, or replace the recovery codes (each needs a code). |
| `/users/addresses/` | signed in | Address book (CRUD; one default). |

## Catalog

| Method and path | Who | What |
|---|---|---|
| `GET /catalog/products/` | anyone | Products. Filters: `category` (slug, includes sub-categories), `brand__slug`, `is_featured`, `min_price`, `max_price`, `in_stock`, `on_sale`, `search` (typo-tolerant), `ordering` (`price`, `-created_at`, `-rating_score`). Paginated by `?page=N`; add `paginate=cursor` for cursor pages (follow the `next` link; used by the shop's infinite scroll; search ranked by relevance stays on page numbers). |
| `GET /catalog/products/{slug}/` | anyone | One product with variants, images, rating and any live `flash_sale`. During a flash sale `price` is the sale price and `compare_at_price` the normal one. |
| `GET /catalog/products/best_sellers/` | anyone | Best sellers. |
| `GET/POST /catalog/products/{slug}/reviews/` | anyone / verified buyers | Reviews with a rating summary; buyers of delivered orders can post. |
| `PATCH/DELETE /catalog/reviews/{id}/` | review author | Edit or delete your review. |
| `GET /catalog/categories/`, `/catalog/brands/` | anyone | Departments, categories and brands. |
| `GET /catalog/suggest/?q=` | anyone | Search suggestions (categories, brands, products). |
| `/catalog/wishlist/`, `GET /catalog/wishlist/ids/` | signed in | Saved items. |

## Cart, checkout and orders

| Method and path | Who | What |
|---|---|---|
| `GET/PUT /orders/cart/` | signed in | Server copy of the cart (restore on sign-in; powers the abandoned-cart email). |
| `GET /delivery/options/` | anyone | Active delivery zones, pickup stations and the free-delivery threshold. |
| `GET /payments/options/?delivery_method=` | anyone | Payment methods available for that delivery method. |
| `POST /promotions/vouchers/check/` | signed in | Preview a voucher's discount for a subtotal. |
| `POST /orders/` | signed in | Place an order: items, delivery method, zone or pickup station, address, phone, optional `voucher_code`. Prices, fees, discounts and totals are computed on the server. |
| `GET /orders/`, `GET /orders/{id}/` | owner | Your orders with timeline, payment status and `returnable_until`. |
| `POST /orders/{id}/cancel/` | owner | Cancel while pending or confirmed and unpaid. |
| `POST /payments/start/` | owner | Start payment for an order (mobile money prompt, card intent, or offline instructions). |
| `GET /payments/orders/{id}/status/`, `/payments/orders/{id}/methods/` | owner | Poll payment status; methods for an order. |
| `POST /payments/create-intent/` | owner | Stripe card payment intent. |
| `POST /payments/flutterwave/webhook/`, `/payments/webhook/` | providers | Flutterwave and Stripe webhooks (signature-checked, idempotent). |

## Promotions and returns

| Method and path | Who | What |
|---|---|---|
| `GET /promotions/flash-sales/` | anyone | Products on a live flash sale, ending soonest first. |
| `GET/POST /returns/` (`?order=`) | signed in | Your return requests; create one (multipart: `order`, `reason`, `details`, `items` as JSON, up to 3 `photos`) within 7 days of delivery. |
| `GET /returns/{id}/` | owner | One return request. |

## Staff

| Method and path | What |
|---|---|
| `GET /dashboard/summary/` | Today's sales, 14-day series, queue counts, awaiting payment, open returns, low stock, best sellers. |
| `GET /dashboard/orders/` | All orders. `?status=` (a status, `open` or `unpaid`), `?q=` (order number, name, email, phone). |
| `GET /dashboard/orders/{id}/` | Order with customer details and allowed next statuses. |
| `POST /orders/{id}/status/` | Move an order (`status`, optional `note`). Cancelling restocks and releases vouchers and flash-sale units. |
| `POST /dashboard/orders/{id}/mark-paid/` | Record a cash, pickup or bank transfer payment. |
| `GET /dashboard/returns/`, `POST /dashboard/returns/{id}/status/` | Work return requests (`approved`, `rejected`, `received`, `refunded` with optional `refund_amount` and `note`). |
| `GET /dashboard/reports/sales/?from=&to=` | Sales report (dates `YYYY-MM-DD`, up to a year). |
| `GET /dashboard/reports/orders.csv?from=&to=` | Orders CSV. |
| `POST /orders/pos/`, `POST /orders/{id}/send_receipt/` | Point of sale: record an in-store sale; email a receipt. |

## Other

| Method and path | What |
|---|---|
| `POST /newsletter/subscribe/` | Newsletter sign-up. |
| `POST /newsletter/contact/` | Contact form (rate limited). |

## Scheduled jobs (Celery beat)

| Job | When |
|---|---|
| `apps.orders.tasks.send_abandoned_cart_reminders` | Hourly |
| `apps.inventory.tasks.send_low_stock_alert` | Daily 07:00 store time |
