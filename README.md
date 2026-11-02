## Nald Store

A single-store online marketplace for Uganda (UGX pricing): a Django REST API and a Next.js storefront, backed by Postgres, Redis and Celery, fully dockerized.

**What it does**

- **Shopping:** departments and categories, typo-tolerant search as you type, a Jiji-style product page, reviews from verified buyers, saved items, recently viewed, infinite scroll.
- **Checkout for Uganda:** MTN MoMo and Airtel Money (Flutterwave), cash on delivery, pay at pickup, bank transfer and card (Stripe); delivery zones and pickup stations; order tracking with SMS updates (Africa's Talking).
- **Promotions:** voucher codes, flash sales with a countdown, abandoned-cart emails.
- **Running the store:** an owner dashboard (order queue, payments, low stock, packing slips), returns and refunds, sales reports with CSV export, a point of sale, and a branded Django admin.
- **Accounts:** email or Google sign-in, email verification, address book, account settings.

**Documentation**

- [Owner's guide](docs/owner-guide.md): day-to-day running of the shop.
- [Configuration](docs/configuration.md): every setting and integration key.
- [API overview](docs/api.md): endpoints by area (full schema at `/api/docs/`).
- [Changelog](CHANGELOG.md): what changed in each release.
- [PLAN.md](PLAN.md): architecture, scaling and hosting options.

### Prerequisites

- Docker and Docker Compose
- Node.js 20+ and Python 3.12 are only needed if you want to run frontend/backend tooling (lint, tests) outside containers

### Quick start (one command, production-like)

The everyday local setup is the production-like stack: gunicorn, the built Next.js app and nginx, all on **http://localhost:8080**.

```bash
cp .env.prod.example .env.prod   # set DJANGO_SECRET_KEY and POSTGRES_PASSWORD (python3 -c "import secrets; print(secrets.token_urlsafe(50))")
make up      # build and start (rerun after pulling new code)
make admin   # create your admin login (asks for email and password)
make seed    # optional: ~1,000 demo products, orders, reviews and flash sales
```

- Store: http://localhost:8080
- Admin: http://localhost:8080/admin/ (sign in with your **email**)
- Store dashboard: sign in on the store, then click **Dashboard** in the header

`make help` lists everything else (`down`, `logs`, `password EMAIL=...`, `seed-clear`, `shell`). Settings live in `.env.prod`. Code changes need `make up` again, since the images are built from the source.

### Developing with hot reload (optional)

For working on the code, the dev stack reloads on every save. It has its own database, so create an admin there too. Stop one stack before starting the other to save memory.

```bash
cp .env.example .env
cp frontend/.env.example frontend/.env
docker compose up --build
docker compose exec backend python manage.py createsuperuser
```

Frontend http://localhost:3000, API http://localhost:8000/api/v1/ (docs at `/api/docs/`), admin http://localhost:8000/admin/.

### Demo data (optional)

A fresh install starts with an **empty store**: add departments, brands, and products in the admin. On the production-like stack, `make seed` loads the demo data and `make seed-clear` removes it. The commands below are the dev-stack equivalents:

```bash
# Optional: download ~60 extra demo photos (Wikimedia Commons, see manifest.json) for more variety
docker compose exec backend python manage.py fetch_demo_images

docker compose exec backend python manage.py seed_demo                  # 36 hand-written products
docker compose exec backend python manage.py seed_demo --products 1000  # plus ~1,000 generated ones
docker compose exec backend python manage.py seed_demo --clear          # remove all demo data
```

- Demo rows are flagged `is_demo` (filterable in the admin). `--clear` and re-seeding only ever delete those, plus the demo customer's orders. Your real products, categories, brands, and orders are never touched.
- If a real order references a demo product, that product is hidden (`is_active=False`) instead of deleted, so the order stays intact.
- `--no-images` skips photos (faster). The command refuses to run when `DEBUG` is off unless you pass `--force`.
- Seeded before demo flags existed? Run `seed_demo --adopt-legacy` once to mark that older demo data so it can be cleared.
- Generated products use real brands and model names with illustrative prices. Demo photos are CC-licensed; credits are in `backend/apps/catalog/demo_images/CREDITS.md` and `manifest.json`.

### Production build

**On your machine:** see Quick start above (`make up`). It is the same build a server runs, with plain HTTP and no domain.

**Deploy to a server** (a VPS with Docker, ports 80/443 open, and your domain's DNS pointing at it): set `DOMAIN`, `ACME_EMAIL`, `DJANGO_ALLOWED_HOSTS`, `CSRF_TRUSTED_ORIGINS`, `FRONTEND_URL`, and `MEDIA_URL` in `.env.prod`, then:

```bash
docker compose --env-file .env.prod -f docker-compose.prod.yml up -d --build
```

Traefik gets a Let's Encrypt certificate and redirects HTTP to HTTPS; nginx (`infra/nginx/default.conf`) routes `/api`, `/admin`, `/static` to Django, `/media` to uploaded files, and everything else to Next.js. `NEXT_PUBLIC_*` values are baked into the frontend image at build time, so rebuild after changing them. The backend refuses to start with the placeholder `DJANGO_SECRET_KEY`.

### Running tests

```bash
# Backend (pytest)
docker compose exec backend pytest

# Frontend (typecheck + lint)
cd frontend
npx tsc --noEmit
npm run lint

# Browser tests: checkout on desktop and phone, accessibility (axe, WCAG 2.1 AA)
# and the Lighthouse budget, on a throwaway copy of the store at :8090
make e2e
make e2e-down   # remove the copy afterwards
```

The browser tests use their own database, so they never add test accounts or orders to your store. Reports land in `e2e/playwright-report` and `e2e/lighthouse-report`; [`e2e/lighthouserc.js`](e2e/lighthouserc.js) explains the budget.

### Environment variables

Both `.env.example` (repo root, read by `docker compose`) and `frontend/.env.example` document every variable. Everything works out of the box with the defaults; the pieces below are optional integrations that no-op (hide their UI, or log instead of send) when left blank:

| Feature | Backend (`.env`) | Frontend (`frontend/.env`) |
|---|---|---|
| Payments | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` | `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY` |
| Google Sign-In | `GOOGLE_CLIENT_ID` | `NEXT_PUBLIC_GOOGLE_CLIENT_ID` (same value) |
| Email (order confirmations, password reset) | `EMAIL_HOST`, `EMAIL_HOST_USER`, `EMAIL_HOST_PASSWORD` | None |
| WhatsApp contact/ordering | None | `NEXT_PUBLIC_WHATSAPP_NUMBER` |

**Google Sign-In setup:** create an OAuth 2.0 Client ID (Web application) in [Google Cloud Console](https://console.cloud.google.com/apis/credentials), and add `http://localhost:3000` (not `:8000` and not any other port) as an Authorized JavaScript origin. Only the Client ID is needed (this app verifies ID tokens client-side; the Client Secret is unused). Put the same value in both `.env`'s `GOOGLE_CLIENT_ID` and `frontend/.env`'s `NEXT_PUBLIC_GOOGLE_CLIENT_ID`.

**Email setup:** for Gmail, `EMAIL_HOST_PASSWORD` must be a 16-character [App Password](https://myaccount.google.com/apppasswords) (requires 2-Step Verification enabled), not your regular account password. Leave `EMAIL_BACKEND` unset to just print emails to the `backend`/`celery` container logs instead of sending real mail.

Never commit real values for any of the above. `.env` and `frontend/.env` are gitignored. If a secret is ever accidentally committed, rotate it; removing the file from a later commit does not remove it from git history.

### Running the store

Staff accounts (`is_staff`, e.g. from `createsuperuser`) get a **Dashboard** link in the site header:

- **/dashboard**: today's and 7-day sales, the order queue, orders awaiting payment, open returns, low stock and best sellers.
- **/dashboard/orders**: every order with status tabs and search. Move orders along (confirm, pack, dispatch, deliver) or mark cash, pickup and bank transfer orders paid. Each order has a printable packing slip.
- **/dashboard/returns**: approve or reject return requests, mark items received (they go back into stock), then record the refund after sending the money.
- **/dashboard/reports**: revenue by day, category, payment method and channel for any period, plus a CSV of orders.
- **/pos**: in-store sales.

The Django admin (`/admin/`) is branded too. It opens with today's numbers, and **Catalog > Product variants** is the stock list for restocking.

Scheduled jobs run from the Celery worker: an hourly abandoned-cart reminder and a 07:00 low-stock email to `ADMIN_EMAIL` (the threshold is `LOW_STOCK_THRESHOLD`, default 5). Times follow `TIME_ZONE` (default `Africa/Kampala`).

The [owner's guide](docs/owner-guide.md) walks through the daily routine, payments, returns, stock, delivery and promotions.

### Repo layout

```
backend/     Django project
  config/      settings (base, dev, prod, test), URLs, Celery
  apps/        users, catalog, orders, delivery, payments, promotions,
               returns, dashboard, inventory, marketing, core
  templates/   branded Django admin
frontend/    Next.js storefront (App Router): app/ pages, components/, lib/
infra/       nginx config
e2e/         browser tests (Playwright + axe) and the Lighthouse budget
docs/        owner's guide, configuration, API overview
.github/     CI workflows: backend, frontend, e2e
Makefile     the production-like local stack (make help)
```

### CI

Three GitHub Actions workflows run on push/PR: `backend-ci` (ruff + pytest against ephemeral Postgres/Redis service containers), `frontend-ci` (ESLint + `tsc --noEmit`) and `e2e` (the production build in Docker, then Playwright checkout tests, axe accessibility checks and the Lighthouse budget; reports are attached to the run). Neither currently needs real secrets; tests mock out email, Google auth, and Celery tasks. If a future deploy workflow needs real credentials, add them as [GitHub Actions secrets](https://docs.github.com/en/actions/security-guides/using-secrets-in-github-actions), never as committed files.
