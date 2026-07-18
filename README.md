## Ecommerce Platform

Django REST API + Next.js storefront + Postgres + Redis + Celery, fully dockerized.
See `PLAN.md` for the full architecture, scaling, and hosting plan.

### Run it locally

```bash
cp .env.example .env
docker compose up --build
```

- Frontend: http://localhost:3000
- API: http://localhost:8000/api/
- API docs (Swagger): http://localhost:8000/api/docs/
- Admin: http://localhost:8000/admin/

Create a superuser once the containers are up:

```bash
docker compose exec backend python manage.py createsuperuser
```

### Repo layout

```
backend/     Django project (config/ = settings, apps/ = feature apps)
frontend/    Next.js storefront (App Router)
infra/       nginx config, k8s manifests (add as needed)
.github/     CI workflows for backend and frontend
```

### First things to customize

1. Rotate `DJANGO_SECRET_KEY` and Stripe keys in `.env`.
2. Run `docker compose exec backend python manage.py makemigrations` after editing any model — migrations aren't pre-generated in this scaffold.
3. Add products via `/admin/` to see the storefront populated.
