# Ecommerce Platform — Full Plan

Stack: Django + DRF, PostgreSQL, Next.js, Redis, Celery, Docker. Target: mid-size growth, room to scale to enterprise traffic without a rewrite.

This document covers the repo strategy, the folder structure in this scaffold, and three concrete hosting paths depending on how much infrastructure you want to manage yourselves.

---

## 1. Repo strategy

**Monorepo** (what this scaffold uses): `backend/`, `frontend/`, and `infra/` in one repository. At your team size, a monorepo means one PR can change an API field and the frontend call site together, one CI run tests both, and there's no version-drift between the two. Split into separate repos later only if backend and frontend end up on entirely different release cadences or owned by different teams with different access needs.

Branching: trunk-based is simplest here — `main` always deployable, short-lived feature branches, PR + CI required to merge. Tag releases (`v1.2.0`) once you have external integrations (mobile app, partner API) that need a stable reference point.

---

## 2. What's in this scaffold

```
ecommerce-platform/
├── backend/
│   ├── config/
│   │   ├── settings/base.py    # shared settings, env-var driven
│   │   ├── settings/dev.py     # DEBUG=True, permissive CORS
│   │   ├── settings/prod.py    # HSTS, secure cookies, SSL redirect
│   │   ├── celery.py           # Celery app bound to Django settings
│   │   ├── urls.py             # root URL router
│   │   └── wsgi.py / asgi.py
│   ├── apps/
│   │   ├── core/        # shared abstract models (TimeStampedModel)
│   │   ├── users/       # custom User, addresses, JWT auth endpoints
│   │   ├── catalog/     # Category, Product, ProductVariant, images
│   │   ├── orders/      # Order, OrderItem, async confirmation email task
│   │   ├── payments/    # Stripe PaymentIntent + webhook handling
│   │   └── inventory/   # StockMovement audit trail, async stock decrement
│   ├── requirements/{base,dev,prod}.txt
│   ├── Dockerfile
│   └── entrypoint.sh    # waits for db, runs migrate + collectstatic, then execs CMD
├── frontend/
│   ├── src/app/         # Next.js App Router (SSR/ISR pages)
│   ├── src/lib/api.ts   # typed fetch wrapper, ISR revalidate built in
│   └── Dockerfile       # multi-stage, outputs Next's "standalone" build
├── infra/
│   └── nginx/           # only needed if you're self-hosting the reverse proxy
├── .github/workflows/   # CI: lint + test on PR, build+push image on main
├── docker-compose.yml       # local dev
├── docker-compose.prod.yml  # reference for the self-managed VPS path (Option C)
└── .env.example
```

Why apps are split this way: `catalog`, `orders`, `payments`, `inventory` are separate Django apps with their own models/serializers/views/urls, each importable independently. This is the "modular monolith" from the architecture discussion — one deployable unit today, but each app's boundary is already where you'd cut a microservice out later (e.g. `payments` is the most likely first candidate if you ever need PCI-scope isolation).

Note: migrations aren't pre-generated — run `makemigrations` after your first model tweak, since the exact fields will evolve with your product.

---

## 3. Local development

```bash
cp .env.example .env
docker compose up --build
```

This starts Postgres, Redis, the Django API (auto-reload), a Celery worker, and Next.js (auto-reload) — all wired together, matching prod topology minus the load balancer/CDN.

---

## 4. Hosting — three paths

Pick based on how much DevOps capacity you have. All three use the same Docker images from this repo.

### Option A — Fastest to ship (recommended to start)

**Vercel** (frontend) + **Render or Railway** (backend API, Celery worker, managed Postgres, managed Redis).

Steps:
1. Push this repo to GitHub.
2. On Vercel: "Import Project" → point at `frontend/` as the root directory → set `NEXT_PUBLIC_API_URL` to your backend's URL. Every push to `main` auto-deploys; PRs get preview URLs for free.
3. On Render/Railway: create a Postgres instance and a Redis instance (managed, automatic backups). Create a "web service" from `backend/Dockerfile` for the API, and a second "worker service" from the same image running `celery -A config worker -l info` instead of gunicorn. Set env vars from `.env.example` (secret values, not the placeholders).
4. Point your domain: frontend domain → Vercel; `api.yourdomain.com` → Render/Railway's provided hostname (CNAME).

Why this first: no servers to patch, autoscaling and TLS handled for you, and you can be live same-day. Trade-off: less control over scaling knobs and typically costs more per unit of compute than raw cloud once you're big.

### Option B — AWS (recommended once you outgrow Option A)

Matches the "fully scalable" target most directly since you get fine-grained autoscaling and can add read replicas / Elasticsearch / multi-AZ without migrating platforms again.

Components:
- **ECR** — Docker image registry (CI pushes here).
- **ECS Fargate** — two services: `backend` (gunicorn, behind an ALB) and `celery-worker` (same image, no ALB attached, autoscales on SQS/queue depth or CPU).
- **RDS PostgreSQL** (Multi-AZ) — add a **read replica** when catalog/read traffic grows; point it at `POSTGRES_REPLICA_HOST` (already wired into `settings/base.py`).
- **ElastiCache for Redis** — cache, sessions, Celery broker.
- **OpenSearch Service** — once product search/filtering outgrows Postgres (Phase 2 in the roadmap).
- **S3 + CloudFront** — media storage + CDN (`USE_S3=true` in env, already wired via `django-storages`).
- **ALB** — routes `api.yourdomain.com` to the ECS backend service; handles TLS via ACM certificate.
- **Route 53** — DNS.
- **Vercel still hosts the frontend** — no need to run Next.js on ECS too; Vercel's edge network is purpose-built for it and this avoids reinventing ISR caching on Fargate.

Steps:
1. `aws ecr create-repository --repository-name ecommerce-backend`.
2. CI (`.github/workflows/backend-ci.yml`) builds and pushes the image on every merge to `main` — fill in the commented deploy step with `aws ecs update-service --cluster <name> --service backend --force-new-deployment`.
3. Define two ECS task definitions from the same image: one with `CMD gunicorn ...` (already the Dockerfile default) and one overriding the command to `celery -A config worker -l info`.
4. Set ECS service autoscaling: target-tracking on ALB request count per target for `backend`, and on CPU or a custom queue-depth metric for `celery-worker`.
5. Store secrets (DB password, Stripe keys, `DJANGO_SECRET_KEY`) in **AWS Secrets Manager**, inject into the task definition — don't bake them into the image or commit them.
6. Run `python manage.py migrate` as a one-off ECS task (or a CI step) on each deploy, not inside the running web container.

### Option C — Self-managed VPS (cheapest, most ops work)

Use `docker-compose.prod.yml` on a single beefy VPS (Hetzner, DigitalOcean droplet) with Traefik handling automatic HTTPS via Let's Encrypt.

```bash
scp -r . user@your-server:/opt/ecommerce
ssh user@your-server
cd /opt/ecommerce
cp .env.example .env.prod   # fill in real secrets
docker compose -f docker-compose.prod.yml up -d
```

Good for bootstrapping or low-traffic launches; revisit once you need more than one machine's worth of capacity or zero-downtime deploys — that's your signal to move to Option B.

---

## 5. CI/CD

`.github/workflows/backend-ci.yml` and `frontend-ci.yml` run on every push/PR: lint, test, and (on `main` only) build + push a Docker image. The deploy step is intentionally left as a comment — fill it in for whichever hosting option you pick (`aws ecs update-service`, a Render/Railway deploy hook, or `docker compose pull && up -d` over SSH for the VPS path).

---

## 6. Scaling checklist, tied to the roadmap

| Roadmap phase | Infra change |
|---|---|
| Phase 1 (MVP) | Option A hosting; single Postgres, no replica; no Elasticsearch yet |
| Phase 2 (search, notifications) | Add Elasticsearch/OpenSearch; Celery worker as its own scaled service |
| Phase 3 (traffic growth) | Add Postgres read replica; PgBouncer; move to Option B if not already; CDN in front of media |
| Phase 4 (scale-out) | ECS/k8s autoscaling policies tuned from real traffic data; consider splitting `payments` into its own service if PCI scope demands it |

---

## 7. Rough cost shape (directional, not a quote)

Option A: roughly $50–150/mo at low-mid traffic (Vercel + Render/Railway managed Postgres/Redis tiers).
Option B: roughly $150–500+/mo depending on Fargate task count, RDS instance size, and whether OpenSearch/CloudFront are in use — scales with traffic, so check current AWS pricing before committing.
Option C: cheapest fixed cost (a single VPS, ~$20–80/mo) but you own patching, backups, and failover.

Check current provider pricing pages before budgeting — these numbers move.
