## Shop: Ecommerce Platform

Django REST API + Next.js storefront for an embedded-electronics shop (Uganda, UGX pricing), backed by Postgres, Redis, and Celery, fully dockerized.
See `PLAN.md` for the full architecture, scaling, and hosting plan.

### Prerequisites

- Docker and Docker Compose
- Node.js 20+ and Python 3.12 are only needed if you want to run frontend/backend tooling (lint, tests) outside containers

### Quick start

```bash
cp .env.example .env
cp frontend/.env.example frontend/.env
docker compose up --build
```

- Frontend: http://localhost:3000
- API: http://localhost:8000/api/v1/
- API docs (Swagger): http://localhost:8000/api/docs/
- Admin: http://localhost:8000/admin/

Create an admin login once the containers are up (prompts for email/username/password interactively):

```bash
docker compose exec backend python manage.py createsuperuser
```

The Django admin login form asks for **email**, not username, since the custom `User` model uses email as the login field.

### Demo data (optional)

A fresh install starts with an **empty store**: add departments, brands, and products in the admin. To fill it with demo data instead:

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

### Running tests

```bash
# Backend (pytest)
docker compose exec backend pytest

# Frontend (typecheck + lint)
cd frontend
npx tsc --noEmit
npm run lint
```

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

### Repo layout

```
backend/     Django project (config/ = settings, apps/ = feature apps)
frontend/    Next.js storefront (App Router)
infra/       nginx config, k8s manifests (add as needed)
.github/     CI workflows for backend and frontend
```

### CI

Two GitHub Actions workflows run on push/PR: `backend-ci` (ruff + pytest against ephemeral Postgres/Redis service containers) and `frontend-ci` (ESLint + `tsc --noEmit`). Neither currently needs real secrets; tests mock out email, Google auth, and Celery tasks. If a future deploy workflow needs real credentials, add them as [GitHub Actions secrets](https://docs.github.com/en/actions/security-guides/using-secrets-in-github-actions), never as committed files.
