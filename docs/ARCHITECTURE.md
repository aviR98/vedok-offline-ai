# Vedok Offline AI — Architecture

Reference architecture for agentic coding sessions. Last updated: `2026-12-19`.

## 1. Monorepo Layout

```text
vedok-offline-ai/
├── .editorconfig                  # UTF-8, LF, 2-space default (4-space .py, tabs Makefile)
├── .gitignore                     # Ignores venvs, caches, prebuild dirs, keys/env, weights/DBs; allows !ed25519_test_vector.json & !.env.example
├── .github/workflows/ci.yml       # 3 jobs: backend (active), mobile & web (hashFiles step-guarded until Phases 3/4)
├── docs/
│   ├── ARCHITECTURE.md            # This file — system source of truth
│   ├── DECISIONS.md               # Dated ADRs (ADR-001 through ADR-009)
│   └── ROADMAP.md                 # Phase status & post-MVP backlog
├── backend/                       # Phase 2 DONE — Python 3.12 FastAPI control plane
│   ├── api/index.py               # Vercel @vercel/python entrypoint (`from app.main import app`)
│   ├── app/
│   │   ├── main.py                # App factory: max_body_size, prod docs off, lifespan catalog verify, CORS, SlowAPI, security headers
│   │   ├── config.py              # pydantic-settings configuration
│   │   ├── limiter.py             # SlowAPI + daily-salted HMAC-SHA256 key_func (zero raw IP storage/logging)
│   │   ├── middleware.py          # SecurityHeadersMiddleware + safe error handlers (no input echoes/stack traces in prod)
│   │   ├── signing.py             # Ed25519 sign/verify + rfc8785 JCS canonicalization
│   │   ├── schemas/               # health.py, manifest.py, packs.py, telemetry.py
│   │   ├── routers/               # health.py, models.py, packs.py, telemetry.py
│   │   ├── services/              # catalog.py, telemetry_store.py (Protocol-backed in-memory store)
│   │   └── data/                  # manifest.{payload.,}json, packs.{payload.,}json, public_keys.json
│   ├── scripts/sign_manifest.py   # CLI: keygen | sign | verify
│   ├── tests/                     # conftest.py, fixtures/ed25519_test_vector.json, test_{health,manifest,packs,telemetry,signing,security}.py
│   ├── Dockerfile                 # Multi-stage python:3.12-slim, UID 10001, --no-server-header --no-access-log
│   ├── vercel.json                # @vercel/python routes + defense-in-depth headers
│   ├── pyproject.toml             # [tool.fastapi], [tool.ruff], [tool.pytest.ini_options]
│   ├── requirements.txt           # Pinned runtime deps (fastapi 0.168.3, uvicorn 0.58.0, pydantic 2.14.4, pydantic-settings 2.16.4, slowapi 0.1.10, cryptography 51.0.1, rfc8785 0.1.4)
│   └── requirements-dev.txt       # -r requirements.txt + ruff 0.17.7, pytest 9.2.0, httpx 0.29.0, pip-audit 2.10.1
├── mobile/                        # Phase 3 PLANNED — Expo SDK 57 (RN 0.86, New Arch, Prebuild / Dev Builds)
└── web/                           # Phase 4 PLANNED — Next.js 16.5.3 (React 19.3.1, Tailwind v4.3.5, TS ^6.0.3)
```

## 2. Trust Boundaries & Data Flow

- **Zero login / zero server-side chat storage:** No accounts, auth tokens, prompts, completions, or conversation history ever leave the device.
- **Offline-first inference:** All LLM inference executes locally via `llama.rn` (`n_predict <= 1024`, default `q8_0` KV cache, canceled on `AppState` `background`/`inactive`). No network calls occur during inference.
- **Signed catalog boundary (Ed25519 + RFC 8785):**
  - Both `/v1/models/manifest` and `/v1/packs` serve detached Ed25519 signatures (RFC 8032, 64-byte raw Base64) over UTF-8 bytes of `rfc8785.dumps(payload)`.
  - Private signing keys live strictly offline (never committed, never in Docker/Vercel env). Public keys are pinned by `key_id` (`backend/app/data/public_keys.json` holds the dev/MVP public key `vedok-ed25519-2026-01`; rotate before production).
  - Cross-language parity is verified via `backend/tests/fixtures/ed25519_test_vector.json` (`test_only: true`, public artifacts only — no private key).
- **Download & integrity boundary:** Backend enforces `https://` `download_url` and lowercase 64-hex `sha256` on manifests/packs; mobile `ModelDownloader` re-enforces HTTPS-only, verifies Ed25519 signature, runs RAM/disk guards, streams to `.tmp`, verifies streaming SHA-256, atomically renames, and sets iOS backup exclusion.
- **Local persistence & OS backup exclusion:** Chats/models/packs live in local SQLite (`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;`). Life Pack DBs open read-only via `PRAGMA query_only = ON;`. Preferences live in MMKV v4 Nitro (never PIN/prompts/chats). Kid Mode PIN/secrets use `expo-secure-store` (`AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`). Cloud backup is disabled on Android and excluded per-file on iOS.

## 3. Backend API Contracts (`backend/`)

Global hardening: `max_body_size=16384` app default (`2048` on telemetry POST, `0` on GET routes -> `413`); prod disables `/docs`, `/redoc`, `/openapi.json`; explicit `ALLOWED_ORIGINS` CORS allowlist (`allow_credentials=False`, `GET`/`POST`/`OPTIONS`, `Content-Type` only); security headers (`nosniff`, `DENY`, `no-referrer`, `Permissions-Policy`, `CSP: default-src 'none'; frame-ancestors 'none'`, `X-Permitted-Cross-Domain-Policies: none`, HSTS in `production`); strips `server`/`x-powered-by`; Uvicorn runs `--no-server-header --no-access-log`.

| Endpoint | Limit / Cache | Request / Query | Response |
| --- | --- | --- | --- |
| `GET /health` | Exempt (`no-store`) | — | `200`: `{status: "ok"\|"degraded", service: "vedok-api", version, env, manifest_loaded, manifest_key_id, packs_loaded, packs_key_id}` |
| `GET /v1/models/manifest` | `60/min` (`max-age=300`) | Optional `ram_mb` (`512..65536`), `platform` (`ios\|android`) | `200`: `{schema_version: "1", key_id, algorithm: "Ed25519", canonicalization: "RFC8785", signature, payload, filter}`. **Non-mutating:** `payload.models` is never filtered; query results go in unsigned `filter` (`compatible_model_ids`, `warn_model_ids`, `blocked_model_ids`, `recommended_model_id`). `503` fail-closed if manifest invalid/unsigned. |
| `GET /v1/packs` | `60/min` (`max-age=300`) | Optional `platform` (`ios\|android`), `category` (`^[a-z0-9-]+$`, max 40) | `200`: Same signed envelope (`schema_version`, `key_id`, `algorithm`, `canonicalization`, `signature`, `payload`, `filter`) with `payload.packs` (includes `first-aid-emergency`, `student-formulas`, `offline-basics`) and unsigned `filter: {platform, category, matching_pack_ids}`. `503` fail-closed if invalid/unsigned. |
| `POST /v1/telemetry/benchmarks` | `10/min`, `max_body_size=2048` (`no-store`) | JSON (`extra="forbid"`, `strict=True`): `opt_in: true`, `model_id` (must exist in loaded `manifest.json` -> else `422`), `quant`, `platform`, optional `os_major`, `device_ram_mb` (`512..65536`), `tokens_per_sec` (`0 < x <= 500`, finite), `ttft_ms` (`0 < x <= 60000`, finite), optional `peak_ram_mb` (`64..65536`), optional `context_length` (`256..32768`) | `202`: `{"accepted": true}` (no echoed payload or tracking ID). `413` >2048 B, `422` invalid/unknown `model_id`/extra/missing consent, `429` rate limit. |
| `GET /v1/telemetry/summary` | `60/min` (`max-age=60`) | Optional `platform`, `model_id` | `200`: `{schema_version: "1", generated_at, min_bucket_samples, persistence: "ephemeral-memory", total_samples, buckets[]}`. K-anonymous buckets omit `sample_count < 5` (default); each bucket reports `ram_bucket` (`<4GB`..`12GB+`), `median/p25/p75_tokens_per_sec`, `median_ttft_ms`, `median_peak_ram_mb`. |

**RAM guard thresholds (shared between backend `filter` and mobile `deviceGuard`):** `<= 0.50 * ram_mb` allow, `> 0.50 && < 0.60` warn, `>= 0.60` hard-block.

**Zero-PII `slowapi` rate-limit key:** `hmac.new(secret, f"{ip}:{utc_day}".encode(), sha256).hexdigest()[:32]` (`RATE_LIMIT_SECRET` in prod, ephemeral per-process CSPRNG in dev/test). Daily UTC salt prevents cross-day correlation; raw IPs are never stored or logged. Proxy headers are read only when `TRUST_PROXY_HEADERS=true`.

## 4. Planned `mobile/` Architecture (Phase 3)

- **Stack:** Expo SDK `~57.0.0`, React Native `0.86.x`, React `19.2.3`, New Arch mandatory, Prebuild / Dev Builds (not Expo Go).
- **Native helper module:** `modules/vedok-file-utils/` (local Expo Module) providing streaming 1 MB chunked SHA-256 over file URIs and iOS `NSURLIsExcludedFromBackupKey`.
- **Backup config plugin:** `plugins/withNoBackup.js` (`@expo/config-plugins`) setting Android `android:allowBackup="false"`, `res/xml/data_extraction_rules.xml` (API 31+), and `res/xml/backup_rules.xml` (API <31).
- **Core layout:**
  - `app/` (Expo Router routes: Chat, Models/Packs, Profiles, Settings, hidden Diagnostics).
  - `src/theme/{colors,typography,metrics,ThemeProvider}.js`.
  - `src/config/profiles.js` (3 Family Profiles, Kid Mode).
  - `src/storage/` (SQLite `vedok.db`: `threads`, `messages`, `installed_models`, `life_packs`; `openPackReadOnly()` executing `PRAGMA query_only = ON;`; MMKV `vedok-prefs` via `createMMKV()`).
  - `src/utils/{deviceGuard,cryptoVerify,formatters,logger}.js` (`canonicalize` + `@noble/ed25519` v3 + `@noble/hashes` v2).
  - `src/services/{ModelDownloader,InferenceService}.js` (HTTPS-only download -> Ed25519 -> RAM/disk check -> `.tmp` -> streaming SHA-256 -> atomic move -> backup exclusion; single `LlamaContext`, `MAX_TOKENS_CEILING = 1024`, `AppState` cancellation).

## 5. Planned `web/` Architecture (Phase 4)

- **Stack:** Next.js `16.5.3` (App Router, Turbopack), React `19.3.1`, Tailwind CSS `4.3.5` (`@tailwindcss/postcss`), TypeScript `^6.0.3`, Recharts `3.11.3` (+ `react-is@19.3.1` override), `lucide-react@1.94.0`, ESLint `10.17.0` (`eslint-config-next@16.5.3`), Prettier `3.10.3`, Vitest `5.1.2` + RTL `16.3.3` + `jsdom@31.3.0`.
- **Routes (Vercel Root Dir = `web`, zero API routes/DB/auth/trackers):**
  - `/` — Landing page, offline-first trust pillars, interactive `RamChecker` wired to `GET /v1/models/manifest`, pack grid, store CTAs.
  - `/benchmarks` — Consumes `GET /v1/telemetry/summary` with Recharts `'use client'` charts (`dynamic(..., { ssr: false })`) and accessible table fallback.
  - `/privacy` — Static SSG privacy policy aligned with Google Play Data Safety & Apple App Store Privacy Nutrition Labels (`#data-safety`, `#telemetry`, `#local-storage`, `#backups`, `#deletion`).
- **Security headers (`next.config.ts`):** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, strict `CSP` allowlisting `NEXT_PUBLIC_API_BASE_URL` in `connect-src`.

## 6. Local Development & CI Commands

- **Local runtimes:** `node v22.22.3` (`>=22.22.2` required for `jsdom@31`, `>=22.13` for ESLint 10, `>=22.12` for Vitest 5), `npm 10.9.8`, `python3.12` (`3.12.16`).
- **macOS Homebrew `python@3.12` caveat:** Prefix commands that import stdlib `pyexpat`/`plistlib` (including `pip`/`pytest`/`pip-audit`) with `DYLD_LIBRARY_PATH=/opt/homebrew/opt/expat/lib` if system `/usr/lib/libexpat.1.dylib` lacks `_XML_SetAllocTrackerActivationThreshold`.
- **Backend checks (`cd backend`, using `.venv`):**
  ```bash
  DYLD_LIBRARY_PATH=/opt/homebrew/opt/expat/lib .venv/bin/python -m pip install -r requirements-dev.txt
  .venv/bin/ruff check .
  .venv/bin/ruff format --check .
  DYLD_LIBRARY_PATH=/opt/homebrew/opt/expat/lib ENV=test .venv/bin/pytest -v --strict-markers
  DYLD_LIBRARY_PATH=/opt/homebrew/opt/expat/lib .venv/bin/pip-audit -r requirements.txt --strict --progress-spinner off
  DYLD_LIBRARY_PATH=/opt/homebrew/opt/expat/lib .venv/bin/pip-audit -r requirements-dev.txt --strict --progress-spinner off
  ```
- **Verify signed catalogs:** `DYLD_LIBRARY_PATH=/opt/homebrew/opt/expat/lib .venv/bin/python -m scripts.sign_manifest verify --input app/data/manifest.json --pubkey <b64> --key-id vedok-ed25519-2026-01`
- **CI (`.github/workflows/ci.yml`):** Triggers on `push`/`pull_request` to `main`, `permissions: { contents: read }`, concurrency cancel-in-progress. Runs `backend` (active), `mobile` and `web` (step-guarded by `hashFiles('<dir>/package.json') != ''`).
