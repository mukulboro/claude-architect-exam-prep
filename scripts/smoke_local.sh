#!/usr/bin/env bash
# Runs scripts/smoke.sh against a THROWAWAY backend (temp database, port 8765). Safe to run while the real app is up.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PORT="${SMOKE_PORT:-8765}"
DATA="$(mktemp -d)"
cd "$ROOT/app/backend"
DATA_DIR="$DATA" CONTENT_DIR="$ROOT/content" STATIC_DIR="$ROOT/app/frontend/dist" uv run uvicorn ccarf.main:app --port "$PORT" >"$DATA/server.log" 2>&1 &
PID=$!
trap 'kill $PID 2>/dev/null || true; rm -rf "$DATA"' EXIT
for i in $(seq 1 40); do curl -fs "http://localhost:$PORT/api/health" >/dev/null 2>&1 && break; sleep 1; done
BASE="http://localhost:$PORT" bash "$ROOT/scripts/smoke.sh"
