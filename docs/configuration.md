# Configuration

All settings come from environment variables, so the same images run locally and on a server.

- **Local, production-like (`make up`):** `.env.prod`, copied from `.env.prod.example`. `docker-compose.local-prod.yml` overrides the host and URL settings for http://localhost:8080, so you only need the secret key, the database password and whichever integrations you use.
- **Dev stack (hot reload):** `.env` for the backend and `frontend/.env` for the frontend.
- **Server:** `.env.prod`, with your real domain.

Never commit these files; they're gitignored. Leaving an integration's keys empty switches it off cleanly: emails and SMS go to the logs, and the matching payment method is hidden at checkout.

## Core

| Variable | Default | What it does |
|---|---|---|
| `DJANGO_SECRET_KEY` | (none) | Required. Long random string: `python3 -c "import secrets; print(secrets.token_urlsafe(50))"`. Production refuses the placeholder. |
| `DJANGO_DEBUG` | `false` | `true` only on the dev stack. |
| `DJANGO_ALLOWED_HOSTS` | empty | Comma-separated host names the API answers to, e.g. `nald.ug,backend`. |
| `CSRF_TRUSTED_ORIGINS` | empty | Full origins allowed to post forms to the admin, e.g. `https://nald.ug`. |
| `CORS_ALLOWED_ORIGINS` | empty | Dev stack only: the frontend origin when it's on a different port. |
| `FRONTEND_URL` | `http://localhost:3000` | Public store URL, used in emails, SMS and the admin's "View site". |
| `DJANGO_HTTPS` | `true` | Secure cookies and HTTPS redirects in production. The local production-like stack sets it to `false`. |
| `DRF_NUM_PROXIES` | `0` | Proxies in front of Django, so rate limits see the real client IP (`1` behind nginx). |
| `TIME_ZONE` | `Africa/Kampala` | The store's local time: "today" on the dashboard, reports and scheduled emails. |
| `BUSINESS_NAME`, `BUSINESS_SHORT_NAME` | `Nald Store` | Name used in emails, SMS and the admin. |

## Database, cache and background jobs

| Variable | Default | What it does |
|---|---|---|
| `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` | `ecommerce` / `ecommerce` / (none) | Database name and login. |
| `POSTGRES_HOST`, `POSTGRES_PORT` | `db` / `5432` | Where Postgres runs. |
| `POSTGRES_REPLICA_HOST` | empty | Optional read replica. |
| `REDIS_URL` | `redis://redis:6379/0` | Cache, rate limits and the Celery broker. |
| `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND` | `REDIS_URL` | Override only if Celery uses a different Redis. |

## Store rules

| Variable | Default | What it does |
|---|---|---|
| `FREE_DELIVERY_THRESHOLD` | `0` (off) | Orders with a subtotal at or above this (UGX) deliver free. |
| `LOW_STOCK_THRESHOLD` | `5` | Variants at or below this show as low stock and go in the daily email. |
| `ADMIN_EMAIL` | empty | Gets new-order notifications and the daily low-stock email. |
| `STAFF_REQUIRE_TWO_FACTOR` | `true` | Staff must sign in with two-step login (a code from an authenticator app) to use the dashboard, point of sale, staff API and Django admin. Set `false` only for a quick local demo. |

## Payments

| Variable | What it does |
|---|---|
| `FLUTTERWAVE_SECRET_KEY` | Turns on MTN MoMo and Airtel Money. Use a test key (`FLWSECK_TEST-...`) first. |
| `FLUTTERWAVE_WEBHOOK_HASH` | The secret hash you set in the Flutterwave dashboard; webhooks without it are rejected. Webhook URL: `https://<your-domain>/api/v1/payments/flutterwave/webhook/`. |
| `FLUTTERWAVE_BASE_URL` | Default `https://api.flutterwave.com/v3`. |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | Turn on card payments. Webhook URL: `https://<your-domain>/api/v1/payments/webhook/`. |
| `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` | Stripe's publishable key for the checkout card form (frontend, baked in at build time). |
| `PAYMENT_CASH_ON_DELIVERY`, `PAYMENT_PAY_AT_PICKUP` | Default `true`; set `false` to hide them at checkout. |
| `BANK_TRANSFER_BANK_NAME`, `BANK_TRANSFER_ACCOUNT_NAME`, `BANK_TRANSFER_ACCOUNT_NUMBER`, `BANK_TRANSFER_BRANCH`, `BANK_TRANSFER_SWIFT_CODE` | Bank transfer appears at checkout once the bank name and account number are set. Customers see these details plus an order reference. |

## Email and SMS

| Variable | What it does |
|---|---|
| `EMAIL_BACKEND` | Empty prints emails to the logs. For real email: `django.core.mail.backends.smtp.EmailBackend`. |
| `EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USE_TLS` | SMTP server; for Gmail `smtp.gmail.com`, `587`, `true`. |
| `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD` | SMTP login. For Gmail the password is a 16-character [App Password](https://myaccount.google.com/apppasswords), not your normal password. If you keep it in a shell profile, put it in quotes (it contains spaces). |
| `DEFAULT_FROM_EMAIL` | The sender address customers see. |
| `AFRICASTALKING_USERNAME`, `AFRICASTALKING_API_KEY` | Turn on SMS. Username `sandbox` with a sandbox key sends to Africa's Talking's simulator only. |
| `AFRICASTALKING_SENDER_ID` | Optional registered sender name. |

## Sign-in

| Variable | What it does |
|---|---|
| `GOOGLE_CLIENT_ID` | Backend: verifies Google sign-in tokens. |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Frontend: shows the Google button (same value). In Google Cloud Console add every store origin as an Authorized JavaScript origin, e.g. `http://localhost:8080` and `https://<your-domain>`. |

## Frontend (baked in at build time)

`NEXT_PUBLIC_*` values are compiled into the frontend, so rebuild (`make up`) after changing them.

| Variable | What it does |
|---|---|
| `NEXT_PUBLIC_CONTACT_PHONE`, `NEXT_PUBLIC_CONTACT_EMAIL`, `NEXT_PUBLIC_WHATSAPP_NUMBER`, `NEXT_PUBLIC_BUSINESS_HOURS` | Contact details shown in the header, footer, Contact page and packing slips. |
| `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` | Turn on [Plausible](https://plausible.io) analytics for this domain (e.g. `yourdomain.com`). No cookies, so no consent banner. In Plausible, add the goals **Add to cart**, **Begin checkout** and **Purchase** (with revenue in UGX). Self-hosting? Point `NEXT_PUBLIC_PLAUSIBLE_SCRIPT` at your script URL. |
| `NEXT_PUBLIC_GA_MEASUREMENT_ID` | Or use Google Analytics 4 (`G-XXXXXXX`), which receives the standard ecommerce events `view_item`, `add_to_cart`, `begin_checkout`, `purchase` and `search`. GA4 sets cookies: mention it in your privacy policy. Set only one of the two. |
| `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_BROWSER_API_URL`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_MEDIA_HOST` | Set by the compose files; only change them for an unusual setup. |

## Media, monitoring and server deploys

| Variable | What it does |
|---|---|
| `MEDIA_URL` | Public URL for uploaded files (product photos, return photos). |
| `USE_S3`, `AWS_STORAGE_BUCKET_NAME`, `AWS_S3_REGION_NAME`, `AWS_S3_CUSTOM_DOMAIN`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY` | Store uploads on S3 and serve product photos through a CDN, instead of the server's disk. See [Media on S3](#media-on-s3). |
| `SENTRY_DSN` | Send errors to Sentry. |
| `DOMAIN`, `ACME_EMAIL` | Server deploy only: your domain and the email for Let's Encrypt certificates. |
| `REGISTRY` | Optional image registry prefix for server deploys. |

## Media on S3

By default uploads live on the server's disk (`backend/mediastorage`, served by nginx at `/media/`). For a bigger catalogue, or more than one server, put them on S3 behind CloudFront:

1. **Bucket:** create one in the region nearest your customers (for Uganda, `af-south-1` Cape Town or `eu-west-1`). Leave **Block public access** on for ACLs; access comes from the bucket policy below.
2. **CDN:** create a CloudFront distribution with the bucket as origin (Origin Access Control), and an alternate domain such as `media.yourdomain.com` with a certificate. Without a CDN, use the bucket's own host (`<bucket>.s3.<region>.amazonaws.com`) as the domain below.
3. **Bucket policy:** let CloudFront (or the public, without a CDN) read product, category and demo photos only. Return photos sit under `private/` and stay closed; the app hands out links to them that expire after an hour.

   ```json
   {"Version": "2012-10-17", "Statement": [{
     "Effect": "Allow",
     "Principal": {"Service": "cloudfront.amazonaws.com"},
     "Action": "s3:GetObject",
     "Resource": ["arn:aws:s3:::BUCKET/products/*", "arn:aws:s3:::BUCKET/categories/*", "arn:aws:s3:::BUCKET/demo/*"],
     "Condition": {"StringEquals": {"AWS:SourceArn": "arn:aws:cloudfront::ACCOUNT_ID:distribution/DISTRIBUTION_ID"}}
   }]}
   ```

4. **App user:** an IAM user (or instance role) with `s3:GetObject`, `s3:PutObject`, `s3:DeleteObject` and `s3:ListBucket` on the bucket. Put its keys in `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`.
5. **Settings:** `USE_S3=true`, `AWS_STORAGE_BUCKET_NAME`, `AWS_S3_REGION_NAME`, `AWS_S3_CUSTOM_DOMAIN=media.yourdomain.com`. The frontend loads photos from that domain (the production compose file passes it to the build), so rebuild after changing it.
6. **Move existing files** (once, before switching):

   ```sh
   aws s3 sync backend/mediastorage/ s3://BUCKET/ --exclude "returns/*"
   aws s3 sync backend/mediastorage/returns/ s3://BUCKET/private/returns/
   ```

Uploaded files are never overwritten (a new upload gets a new name), so photos are cached for a year by browsers and the CDN.
