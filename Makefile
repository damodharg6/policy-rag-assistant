# Optional: keep models, caches and packages on an external disk. Write the path of a settings file in
# local.mk (Git ignores it), for example:  STORAGE_ENV := /Volumes/MyDisk/rag-env.sh
-include local.mk
ifneq ($(and $(STORAGE_ENV),$(if $(STORAGE_LOADED),,first)),)

# First run: load the settings, then run make again with them. If the disk is missing, stop here.
ifeq ($(wildcard $(STORAGE_ENV)),)
$(error The external disk is not connected: $(STORAGE_ENV) is missing. Connect it and try again)
endif
GOALS := $(or $(MAKECMDGOALS),help)
.PHONY: $(GOALS)
$(GOALS):
	@. "$(STORAGE_ENV)" && $(MAKE) --no-print-directory STORAGE_LOADED=yes $@

else

ifndef STORAGE_ENV
# Outside the project, because iCloud marks .venv as hidden on a Mac and Python then skips the app.
export UV_PROJECT_ENVIRONMENT ?= $(HOME)/.venvs/policy-rag-assistant
endif

# Works with both the "docker compose" plugin and the separate "docker-compose" command.
COMPOSE := $(shell docker compose version >/dev/null 2>&1 && echo "docker compose" || echo "docker-compose")
API_PORT = $(shell sed -n 's/^API_PORT=//p' .env)

.PHONY: help up down logs env install check test test-unit test-models test-llm llm index sample sample-remove page-check eval-search eval web-dev test-web test-try demo-data paper compare-sizes
help: ## Show the commands
	@grep -hE '^[a-z-]+:.*##' $(MAKEFILE_LIST) | sed -E 's/:.*## /\t/' | expand -t 14

up: env ## Start everything
	$(COMPOSE) up --build --detach --wait api
	@curl --fail --silent --show-error http://127.0.0.1:$(API_PORT)/health && echo
	@echo "Open http://127.0.0.1:$(API_PORT)"

down: ## Stop everything and keep the data
	$(COMPOSE) down

logs: ## Follow the logs
	$(COMPOSE) logs --follow

env:
	@python3 backend/make_env.py

index: ## Index the PDFs listed in data/documents.csv
	uv run python -m rag.documents.index

eval-search: ## Compare the four search methods
	uv run python -m rag.evaluation.search_scores

sample: ## Add three invented practice documents to try the app
	PYTHONPATH=ai uv run python -m scripts.sample

sample-remove: ## Remove the practice documents
	PYTHONPATH=ai uv run python -m scripts.sample --remove

eval: ## Ask every development question and save the scores (needs make llm)
	uv run python -m rag.evaluation.answer_scores

page-check: ## Pick 20 random parts to check by hand
	uv run python -m rag.documents.page_check

install: ## Install the packages for local work
	uv sync --locked
	@ln -sfn "$$UV_PROJECT_ENVIRONMENT" .venv  # so that editors find Python
	cd frontend && npm ci --no-fund --no-audit

paper: ## Write the research paper from the saved results
	PYTHONPATH=ai uv run python -m scripts.build_paper

compare-sizes: ## Compare part sizes on the development questions (slow)
	PYTHONPATH=ai uv run python -m scripts.compare_part_sizes

demo-data: ## Make the examples on the demo page again
	PYTHONPATH=ai uv run python -m scripts.build_demo

web-dev: ## Website with live reload on http://127.0.0.1:5183 (needs make up)
	cd frontend && npm run dev -- --host 127.0.0.1

test-web: ## Tests of the website
	cd frontend && npm test

test-try: ## Test the public page with its real search model
	cd frontend && npm run test:model

check: ## Formatting, lint and types
	uv run python -m ruff format --check .
	uv run python -m ruff check .
	uv run python -m mypy
	cd frontend && npm run check

test-unit: ## Fast tests, no database
	uv run python -m pytest tests/unit

test: env ## All tests, with a real PostgreSQL
	$(COMPOSE) up --detach --wait db
	REQUIRE_DATABASE=1 uv run python -m pytest

llm: ## Start the language model server (keep this window open)
	ollama serve

test-llm: env ## Ask the real language model (Ollama must be running)
	$(COMPOSE) up --detach --wait db
	REQUIRE_DATABASE=1 uv run python -m pytest -m llm --durations=0

test-models: ## Tests with the real models (downloads them once)
	uv run python -m pytest -m models $(ARGS)

endif
