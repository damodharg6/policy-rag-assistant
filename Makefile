# Works with both the "docker compose" plugin and the separate "docker-compose" command.
COMPOSE := $(shell docker compose version >/dev/null 2>&1 && echo "docker compose" || echo "docker-compose")
# Kept outside the project: iCloud marks .venv as hidden on a Mac, and Python then skips the app.
export UV_PROJECT_ENVIRONMENT ?= $(HOME)/.venvs/policy-rag-assistant
API_PORT = $(shell sed -n 's/^API_PORT=//p' .env)

.PHONY: help up down logs env install check test test-unit test-models test-llm index page-check eval-search web-dev test-web demo-data
help: ## Show the commands
	@grep -E '^[a-z-]+:.*##' $(MAKEFILE_LIST) | sed -E 's/:.*## /\t/' | expand -t 14

up: env ## Start everything
	$(COMPOSE) up --build --detach --wait api
	@curl --fail --silent --show-error http://127.0.0.1:$(API_PORT)/health && echo
	@echo "Open http://127.0.0.1:$(API_PORT)"

down: ## Stop everything and keep the data
	$(COMPOSE) down

logs: ## Follow the logs
	$(COMPOSE) logs --follow

env:
	@python3 scripts/make_env.py

index: ## Index the PDFs listed in data/documents.csv
	uv run python -m policy_rag.documents.index

eval-search: ## Compare the four search methods
	uv run python -m policy_rag.evaluation.search_scores

page-check: ## Pick 20 random parts to check by hand
	uv run python -m policy_rag.documents.page_check

install: ## Install the packages for local work
	uv sync --locked
	cd web && npm ci --no-fund --no-audit

demo-data: ## Make the examples on the demo page again
	uv run python scripts/build_demo.py

web-dev: ## Website with live reload on http://127.0.0.1:5183 (needs make up)
	cd web && npm run dev -- --host 127.0.0.1

test-web: ## Tests of the website
	cd web && npm test

check: ## Formatting, lint and types
	uv run python -m ruff format --check .
	uv run python -m ruff check .
	uv run python -m mypy
	cd web && npm run check

test-unit: ## Fast tests, no database
	uv run python -m pytest tests/unit

test: env ## All tests, with a real PostgreSQL
	$(COMPOSE) up --detach --wait db
	REQUIRE_DATABASE=1 uv run python -m pytest

test-llm: env ## Ask the real language model (Ollama must be running)
	$(COMPOSE) up --detach --wait db
	REQUIRE_DATABASE=1 uv run python -m pytest -m llm --durations=0

test-models: ## Tests with the real models (downloads them once)
	uv run python -m pytest -m models $(ARGS)
