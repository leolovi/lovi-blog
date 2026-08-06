# Leo Lovi Blog · FastAPI image (built sequentially on ECS)
FROM ghcr.io/astral-sh/uv:python3.12-bookworm-slim AS builder
WORKDIR /app
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy
COPY apps/server-api/pyproject.toml ./
RUN uv sync --no-install-project --no-dev
COPY apps/server-api/blogv2_api ./blogv2_api
COPY db ./db
RUN uv sync --no-dev

FROM python:3.12-slim-bookworm
WORKDIR /app
RUN useradd -m -u 1000 appuser
COPY --from=builder /app /app
ENV PATH="/app/.venv/bin:$PATH" PYTHONUNBUFFERED=1
USER appuser
EXPOSE 8000
CMD ["sh", "-c", "alembic -c db/alembic.ini upgrade head && uvicorn blogv2_api.main:app --host 0.0.0.0 --port 8000"]
