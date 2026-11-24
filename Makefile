.PHONY: up test smoke check seed-check lint-bank

up: ## build and run on http://localhost:8000
	docker compose up --build

test: ## backend unit tests
	cd app/backend && uv run pytest -q

smoke: ## end-to-end smoke against a throwaway server + temp DB (never touches your real progress)
	bash scripts/smoke_local.sh

check: lint-bank test smoke ## everything

seed-check: ## load content into a throwaway DB and print counts
	cd app/backend && DATA_DIR=$$(mktemp -d) CONTENT_DIR=$(CURDIR)/content uv run python -c "import logging;logging.basicConfig(level=logging.INFO);from ccarf.app import create_app;from fastapi.testclient import TestClient;print(TestClient(create_app()).get('/api/health').json())"

lint-bank: ## validate the question bank
	uv run python scripts/bank.py lint
