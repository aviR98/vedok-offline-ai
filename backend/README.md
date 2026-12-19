# `backend/` — FastAPI Control Plane

Python `3.12` API serving Ed25519-signed catalogs and zero-PII k-anonymous telemetry. Zero accounts, zero chat storage.

## Key Files

| Path | Responsibility |
| --- | --- |
| `api/index.py` | Vercel `@vercel/python` entrypoint (`from app.main import app`) |
| `app/main.py` | `create_app()`, lifespan catalog verify, CORS allowlist, SlowAPI, `max_body_size` |
| `app/config.py` | Pydantic `Settings` (env template: `.env.example`) |
| `app/signing.py` | Ed25519 sign/verify + `rfc8785` JCS canonicalization |
| `app/limiter.py` | Daily-salted HMAC-SHA256 `slowapi` key (no raw IP storage/logging) |
| `app/middleware.py` | Security headers (`no-referrer`, `DENY`, `nosniff`, CSP, HSTS in prod) & safe errors |
| `app/routers/` | `health.py`, `models.py`, `packs.py`, `telemetry.py` |
| `app/schemas/` | Strict Pydantic v2 contracts (`extra="forbid"`, `strict=True` on telemetry) |
| `app/services/catalog.py` | Fail-closed loader + non-mutating `filter` projections (`<0.50`/`0.50–0.60`/`>=0.60`) |
| `app/services/telemetry_store.py` | `TelemetryStore` protocol + bounded `InMemoryTelemetryStore` (`ephemeral-memory`) |
| `app/data/` | `manifest.{payload.,}json`, `packs.{payload.,}json`, `public_keys.json` |
| `scripts/sign_manifest.py` | CLI: `keygen`, `sign`, `verify` (see [docs/WORKFLOWS.md](../docs/WORKFLOWS.md)) |
| `tests/` | 6 pytest modules + `fixtures/ed25519_test_vector.json` (public parity fixture) |
| `Dockerfile` / `vercel.json` | Non-root UID `10001` single-worker container & Vercel config |

## Env Vars (`.env.example`)

`ENV`, `ALLOWED_ORIGINS` (no `*`), `RATE_LIMIT_SECRET` (>=32 chars in prod), `RATE_LIMIT_STORAGE_URI` (`memory://` or Redis), `TRUST_PROXY_HEADERS` (`false`), `MANIFEST_KEY_ID`, `MANIFEST_PUBLIC_KEY_B64`, `MAX_BODY_BYTES` (`16384`), `TELEMETRY_MAX_BODY_BYTES` (`2048`), `TELEMETRY_MIN_BUCKET_SAMPLES` (`5`), `TELEMETRY_MAX_BUCKETS` (`256`), `TELEMETRY_MAX_SAMPLES_PER_BUCKET` (`500`).

## Endpoints

`GET /health` · `GET /v1/models/manifest` · `GET /v1/packs` · `POST /v1/telemetry/benchmarks` (`202`) · `GET /v1/telemetry/summary`. Full schemas in [docs/ARCHITECTURE.md](../docs/ARCHITECTURE.md#3-backend-api-contracts-backend).

## Commands

```bash
python3.12 -m venv .venv && source .venv/bin/activate
pip install -r requirements-dev.txt
uvicorn app.main:app --reload --no-server-header --no-access-log

ruff check . && ruff format --check .
ENV=test pytest -v --strict-markers
pip-audit -r requirements.txt --strict --progress-spinner off
pip-audit -r requirements-dev.txt --strict --progress-spinner off
```

> macOS Homebrew `python@3.12`: prefix `pip`/`pytest`/`pip-audit` with `DYLD_LIBRARY_PATH=/opt/homebrew/opt/expat/lib` if `libexpat` lacks `_XML_SetAllocTrackerActivationThreshold`.
