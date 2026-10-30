#!/bin/sh
set -e

echo "Waiting for database..."
python - <<PYEOF
import os, time, psycopg2
host = os.environ.get("POSTGRES_HOST", "db")
port = os.environ.get("POSTGRES_PORT", "5432")
for _ in range(30):
    try:
        psycopg2.connect(host=host, port=port, dbname=os.environ.get("POSTGRES_DB","ecommerce"),
                          user=os.environ.get("POSTGRES_USER","ecommerce"),
                          password=os.environ.get("POSTGRES_PASSWORD","ecommerce"))
        break
    except Exception:
        time.sleep(1)
else:
    raise SystemExit("database never became available")
PYEOF

# Only the API container migrates; the worker shares this entrypoint and
# would otherwise race it on a fresh database (duplicate CREATE TABLE).
if [ "${SKIP_MIGRATIONS:-0}" != "1" ]; then
    python manage.py migrate --noinput
    python manage.py collectstatic --noinput --clear || true
fi

exec "$@"
