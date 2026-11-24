# syntax=docker/dockerfile:1
FROM node:20 AS frontend
WORKDIR /fe
COPY app/frontend/ ./
RUN (npm ci || npm install) && npm run build

FROM python:3.12-slim
COPY --from=ghcr.io/astral-sh/uv:latest /uv /usr/local/bin/uv
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PROJECT_ENVIRONMENT=/app/backend/.venv
WORKDIR /app/backend
COPY app/backend/pyproject.toml app/backend/uv.lock app/backend/.python-version ./
RUN uv sync --frozen --no-dev --no-install-project
COPY app/backend/ ./
COPY content/ /app/content/
COPY --from=frontend /fe/dist /app/frontend_dist
ENV PATH="/app/backend/.venv/bin:$PATH" DATA_DIR=/data CONTENT_DIR=/app/content STATIC_DIR=/app/frontend_dist PYTHONUNBUFFERED=1
VOLUME /data
EXPOSE 8000
HEALTHCHECK --interval=15s --timeout=3s --start-period=10s CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8000/api/health', timeout=2)" || exit 1
CMD ["uvicorn", "ccarf.main:app", "--host", "0.0.0.0", "--port", "8000"]
