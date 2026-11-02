# One local setup: the production-like stack (gunicorn, built Next.js, nginx) at http://localhost:8080.
# `make help` lists the commands. Settings come from .env.prod (copy .env.prod.example first).

COMPOSE = docker compose --env-file .env.prod -f docker-compose.local-prod.yml
# A separate throwaway copy for the browser tests: port 8090, its own database and volumes.
E2E = STORE_PORT=8090 STORE_ENV_FILE=e2e/.env.e2e docker compose -p nald-e2e --env-file e2e/.env.e2e -f docker-compose.local-prod.yml

.DEFAULT_GOAL := help

# Settings for the browser-test copy, made on first use with random values (gitignored).
e2e/.env.e2e:
	@printf '# Browser-test copy only (make e2e). Generated; safe to delete.\nDJANGO_SECRET_KEY=%s\nPOSTGRES_DB=ecommerce\nPOSTGRES_USER=ecommerce\nPOSTGRES_PASSWORD=%s\n' "$$(openssl rand -hex 32)" "$$(openssl rand -hex 16)" > $@

.PHONY: help up down restart logs ps admin password reset-2fa seed seed-clear migrate shell e2e-up e2e e2e-down

help: ## List the commands
	@grep -E "^[a-z0-9-]+:.*## " $(MAKEFILE_LIST) | awk -F ":.*## " '{printf "  make %-11s %s\n", $$1, $$2}'

up: ## Build and start everything (rerun after pulling new code)
	$(COMPOSE) up -d --build
	@# nginx caches the old container addresses after a rebuild; a restart picks up the new ones.
	$(COMPOSE) restart nginx
	@echo "Store: http://localhost:8080   Admin: http://localhost:8080/admin/"

down: ## Stop everything (your data is kept)
	$(COMPOSE) down

restart: ## Restart without rebuilding
	$(COMPOSE) restart

logs: ## Follow the logs (Ctrl+C to stop)
	$(COMPOSE) logs -f --tail=100

ps: ## Show what is running
	$(COMPOSE) ps

admin: ## Create an admin (superuser) account
	$(COMPOSE) exec backend python manage.py createsuperuser

password: ## Change a password: make password EMAIL=you@example.com
	$(COMPOSE) exec backend python manage.py changepassword $(EMAIL)

reset-2fa: ## Turn off two-step login for a lost phone: make reset-2fa EMAIL=you@example.com
	$(COMPOSE) exec backend python manage.py reset_two_factor $(EMAIL)

seed: ## Load demo data: 36 curated + 1,000 generated products, orders, reviews, flash sales
	$(COMPOSE) exec backend python manage.py seed_demo --force --products 1000

seed-clear: ## Remove all demo data (your real products and orders are kept)
	$(COMPOSE) exec backend python manage.py seed_demo --force --clear

migrate: ## Apply database migrations (also runs automatically on start)
	$(COMPOSE) exec backend python manage.py migrate

shell: ## Django shell
	$(COMPOSE) exec backend python manage.py shell

e2e-up: e2e/.env.e2e ## Start the browser-test copy on http://localhost:8090 with demo data
	$(E2E) up -d --build --wait
	$(E2E) restart nginx
	$(E2E) exec -T backend python manage.py seed_demo --force --products 40

e2e: e2e-up ## Run the browser tests, accessibility checks and Lighthouse budget (your store's data isn't touched)
	cd e2e && npm ci && npx playwright install chromium && npx playwright test && npx lhci autorun
	@echo "Reports: e2e/playwright-report and e2e/lighthouse-report. Remove the test copy with: make e2e-down"

e2e-down: ## Remove the browser-test copy and its data
	$(E2E) down -v
