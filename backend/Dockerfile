# Pinned multi-arch manifest list digest resolved from Docker Hub (2026-12-19)
FROM python:3.12-slim@sha256:d348349087e79cfc52b4a3eda389c62ff9cee8f71f01cafb9e0f4e3e7eb70c14 AS builder

ENV PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

WORKDIR /build
COPY requirements.txt .
RUN python -m venv /opt/venv \
    && /opt/venv/bin/pip install pip==26.3.1 \
    && /opt/venv/bin/pip install -r requirements.txt

FROM python:3.12-slim@sha256:d348349087e79cfc52b4a3eda389c62ff9cee8f71f01cafb9e0f4e3e7eb70c14 AS runtime

ENV PATH="/opt/venv/bin:$PATH" \
    PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    ENV=production

RUN groupadd --gid 10001 vedok \
    && useradd --uid 10001 --gid 10001 --no-create-home --shell /usr/sbin/nologin vedok

WORKDIR /app
COPY --from=builder /opt/venv /opt/venv
COPY app ./app
COPY api ./api

USER 10001:10001
EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD python -c "import json, sys, urllib.request; r = urllib.request.urlopen('http://127.0.0.1:8000/health', timeout=3); data = json.loads(r.read().decode('utf-8')); sys.exit(0 if r.status == 200 and data.get('status') == 'ok' else 1)"

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000", "--workers", "1", "--no-server-header", "--no-access-log", "--timeout-graceful-shutdown", "10"]
