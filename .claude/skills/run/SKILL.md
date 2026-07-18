---
description: Launch and drive the ecommerce stack (Django API + Next.js storefront + Postgres + Redis + Celery) via docker compose.
---

# Running the ecommerce stack

Full stack: `db` (Postgres), `redis`, `backend` (Django/DRF), `celery`
(worker), `frontend` (Next.js App Router). Local dev uses
`docker-compose.yml` with bind mounts + auto-reload — never
`docker-compose.prod.yml` for local runs.

## Launch

```bash
docker compose up --build
```

`.env` must exist first (`cp .env.example .env` if missing — defaults
are dev-safe and match the `db` service's hardcoded credentials).

First boot only: the app has no pre-generated Django migrations, but
`entrypoint.sh` runs `migrate` unconditionally on every container
start. If you ever wipe `backend/apps/*/migrations/0*.py`, regenerate
them before anything else can come up:

```bash
docker compose run --rm --entrypoint "" backend python manage.py makemigrations
```

(`--entrypoint ""` is required — the default entrypoint runs `migrate`
before your command even executes, which fails with no migrations yet.)

## Known startup quirks (not bugs to keep chasing)

- **`backend` and `celery` both auto-run `migrate` on boot** and can
  race creating the `django_migrations` table on a fresh database,
  producing `MigrationSchemaMissing: ... already exists`. If `backend`
  exits with this, just restart it: `docker compose up backend -d`.
- **Frontend prints `Error: Cannot find module 'next/dist/pages/_app'`
  once on first boot**, then recovers and prints `✓ Ready` a moment
  later. This is a transient Next 14 dev-bundler race on bind-mounted
  filesystems, not a real failure — confirm with `curl localhost:3000`
  rather than treating the first log line as fatal.
- **Port 3000 conflicts** with any other local Next.js dev server
  (`lsof -nP -iTCP:3000 -sTCP:LISTEN`). Either stop the other process
  or remap this project's `frontend` port in `docker-compose.yml`.

## Verify it's actually up

```bash
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:3000/          # 200
curl -s -o /dev/null -w '%{http_code}\n' http://localhost:8000/api/docs/ # 200
curl -s http://localhost:8000/api/catalog/products/                      # {"count":0,...}
```

- Frontend: http://localhost:3000
- API docs (Swagger): http://localhost:8000/api/docs/
- Admin: http://localhost:8000/admin/ (create a user first: `docker compose exec backend python manage.py createsuperuser`)

## Architecture notes that matter for changes

- `frontend`'s `NEXT_PUBLIC_API_URL` is set to `http://backend:8000/api`
  (the compose service DNS name), not `localhost`. Every current API
  call happens in a React Server Component (`src/app/**/page.tsx`), so
  it's resolved from inside the container, not the browser. If a
  Client Component ever needs to call the API directly from the
  browser, it needs a separate browser-reachable URL — `backend` won't
  resolve outside the compose network.
- The frontend `Dockerfile` has a `dev` stage (`FROM deps AS dev`) that
  skips `npm run build` entirely — used by `docker-compose.yml` via
  `target: dev`. The full multi-stage build (with `next build`) is for
  `docker-compose.prod.yml` only. Building the production stage
  locally will fail unless the API is already reachable at
  `localhost:8000` at build time, because the homepage is statically
  generated with ISR and fetches products during `next build`.

## Shut down

```bash
docker compose down          # keep db data
docker compose down -v       # also wipe the pgdata volume
```
