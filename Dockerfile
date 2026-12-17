# Stage 1: install the locked dependencies
FROM python:3.12-slim-trixie AS build
COPY --from=ghcr.io/astral-sh/uv:0.13.17 /uv /bin/uv
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=never
WORKDIR /app
COPY pyproject.toml uv.lock README.md ./
RUN uv sync --locked --no-dev --no-install-project
COPY src ./src
RUN uv sync --locked --no-dev --no-editable

# Stage 2: only what the app needs to run, as a normal user
FROM python:3.12-slim-trixie
RUN useradd --system --uid 10001 --no-create-home app \
    && install -d -o app /models
WORKDIR /app
COPY --from=build /app/.venv ./.venv
COPY alembic.ini ./
ENV PATH="/app/.venv/bin:$PATH" PYTHONUNBUFFERED=1 \
    FASTEMBED_CACHE_PATH=/models HF_HOME=/models/hf
USER app
EXPOSE 8000
CMD ["uvicorn", "--factory", "policy_rag.api.app:create_app_from_settings", "--host", "0.0.0.0", "--port", "8000"]
