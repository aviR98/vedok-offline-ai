# Vedok Offline AI — Architecture

Single source of truth for humans and AI agents. Last verified: `2026-12-19` (commit `5652d37`).

> **Agent Fast Path:** Read only the package README you touch: [backend/README.md](../backend/README.md), [mobile/README.md](../mobile/README.md), [web/README.md](../web/README.md), or [WORKFLOWS.md](WORKFLOWS.md).

## 1. Monorepo Layout

```text
vedok-offline-ai/
├── .editorconfig                  # UTF-8, LF, 2-space default (4-space .py, tabs Makefile)
├── .gitignore                     # Ignores venvs, caches, prebuild dirs, keys/env, weights/DBs; allows !ed25519_test_vector.json & !.env.example
├── .github/workflows/ci.yml       # 3 jobs: backend, mobile, web (hashFiles step-guarded; all 3 packages now active)
├── README.md                      # Root product overview, quickstart & docs index
├── SECURITY.md                    # Vulnerability reporting, threat model & pre-prod checklist
├── docs/
│   ├── ARCHITECTURE.md            # This file — system contracts & trust boundaries
│   ├── DECISIONS.md               # ADR-001 through ADR-010
│   ├── ROADMAP.md                 # Phases 1–4 (Done) + post-MVP backlog
│   └── WORKFLOWS.md               # CI jobs, Ed25519 signing CLI, deploy flows & agent guardrails
├── backend/                       # Phase 2 DONE (7cfd590) — Python 3.12 FastAPI control plane
├── mobile/                        # Phase 3 DONE (1258ab2) — Expo SDK 57 / RN 0.86 offline client
└── web/                           # Phase 4 DONE (5652d37) — Next.js 16.5.3 showcase & benchmarks
```

## 2. Trust Boundaries & Shared Invariants

- **Zero login / zero server-side chat storage:** No accounts, auth tokens, prompts, completions, or chat history leave the device.
- **Offline-first inference (`mobile/`):** Runs locally via `llama.rn@0.13.0` (`MAX_TOKENS_CEILING = 1024`, `DEFAULT_KV_CACHE_TYPE = 'q8_0'`, `DEFAULT_CONTEXT_LENGTH = 4096`), canceled on `AppState` `background`/`inactive`.
- **Signed catalog boundary (Ed25519 + RFC 8785):**
  - `GET /v1/models/manifest` and `GET /v1/packs` return detached Ed25519 signatures (64-byte raw Base64) over UTF-8 bytes of RFC 8785 canonical `payload`.
  - **Non-mutating invariant:** Query params never alter `payload`; results go solely into unsigned `filter`.
  - Private keys live strictly offline (never committed, never in container/Vercel env). Dev/MVP public key ID: `vedok-ed25519-2026-01` (rotate before production).
  - Cross-language parity vector: `backend/tests/fixtures/ed25519_test_vector.json` (public artifacts only).
- **Download & integrity boundary:** Backend Pydantic enforces `https://` `download_url` and lowercase 64-hex `sha256`. Mobile `ModelDownloader.js` re-enforces HTTPS-only, verifies Ed25519 signature, runs RAM/disk guards, streams to `.tmp`, verifies 1 MB chunked SHA-256 via `VedokFileUtils`, atomically renames, and sets iOS backup exclusion.
- **Shared RAM guard thresholds (`backend/app/services/catalog.py`, `mobile/src/utils/deviceGuard.js`, `web/src/lib/ramGuard.ts`):**
  - `ratio < 0.50` → allow / `ok`
  - `0.50 <= ratio < 0.60` → `warn`
  - `ratio >= 0.60` → `block`
  - Disk guard (`mobile/` only): `freeDiskBytes >= ceil(sizeBytes * 1.25) + 256 MiB`.
- **Local persistence & backup exclusion:**
  - App SQLite (`vedok.db`): `PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;`. Tables: `threads`, `messages`, `installed_models`, `life_packs`.
  - Life Packs: opened exclusively via `openPackReadOnly(uri)` executing `PRAGMA query_only = ON;`.
  - Preferences: `react-native-mmkv` v4 (`createMMKV()`, `.remove()`) — never PINs, prompts, or chats.
  - Kid Mode PIN: `expo-secure-store` key `vedok.kid_pin_record.v1`, PBKDF2 (`100_000` iterations, 16-byte salt, 32-byte key), lockout (`MAX_FAILED_ATTEMPTS = 5`, `30s`–`15m`).
  - Android backups disabled via `mobile/plugins/withNoBackup.js` (`android:allowBackup="false"`, `android:usesCleartextTraffic="false"`, `data_extraction_rules.xml`, `backup_rules.xml`).
  - iOS backups excluded per-file via `VedokFileUtils.setExcludedFromBackup(uri)` (`NSURLIsExcludedFromBackupKey`).
- **Zero-PII telemetry & rate limiting:**
  - `slowapi` key: `hmac.new(secret, f"{ip}:{utc_day}".encode(), sha256).hexdigest()[:32]` (`RATE_LIMIT_SECRET` in prod; ephemeral CSPRNG in dev/test). Proxy headers read only if `TRUST_PROXY_HEADERS=true`.
  - Coarse RAM buckets: `<4GB`, `4-6GB`, `6-8GB`, `8-12GB`, `12GB+`. Suppressed below `min_bucket_samples` (default `5`).

## 3. Backend API Contracts (`backend/`)

Global hardening (`app/main.py`, `app/middleware.py`): `max_body_size=16384` default (`2048` on telemetry POST, `0` on GET → `413`); prod disables `/docs`, `/redoc`, `/openapi.json`; explicit `ALLOWED_ORIGINS` CORS (no `*`, `allow_credentials=False`); headers `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `Permissions-Policy: camera=(), microphone=(), geolocation=(), interest-cohort=()`, `Content-Security-Policy: default-src 'none'; frame-ancestors 'none'`, `X-Permitted-Cross-Domain-Policies: none`, HSTS in `production`; strips `server`/`x-powered-by`; Uvicorn runs `--no-server-header --no-access-log`.

| Endpoint | Limit / Cache | Request / Query | Response |
| --- | --- | --- | --- |
| `GET /health` | Exempt (`no-store`) | — | `200`: `{status: "ok"\|"degraded", service, version, env, manifest_loaded, manifest_key_id, packs_loaded, packs_key_id}` |
| `GET /v1/models/manifest` | `60/min` (`max-age=300`) | Optional `ram_mb` (`512..65536`), `platform` (`ios\|android`) | `200`: signed envelope (`schema_version: "1"`, `key_id`, `algorithm: "Ed25519"`, `canonicalization: "RFC8785"`, `signature`, `payload`, `filter`). `503` if invalid/unsigned. |
| `GET /v1/packs` | `60/min` (`max-age=300`) | Optional `platform` (`ios\|android`), `category` (`^[a-z0-9-]+$`, max 40) | `200`: same signed envelope with `payload.packs` (`first-aid-emergency`, `student-formulas`, `offline-basics`) + `filter: {platform, category, matching_pack_ids}`. `503` if invalid/unsigned. |
| `POST /v1/telemetry/benchmarks` | `10/min`, `max_body_size=2048` (`no-store`) | `extra="forbid"`, `strict=True`: `opt_in: true`, `model_id` (must exist in loaded manifest → else `422`), `quant`, `platform`, opt `os_major`, `device_ram_mb` (`512..65536`), `tokens_per_sec` (`0 < x <= 500`, finite), `ttft_ms` (`0 < x <= 60000`, finite), opt `peak_ram_mb` (`64..65536`), opt `context_length` (`256..32768`) | `202`: `{"accepted": true}`. `413` >2048 B, `422` invalid/unknown model/extra field, `429` rate limit. |
| `GET /v1/telemetry/summary` | `60/min` (`max-age=60`) | Optional `platform`, `model_id` | `200`: `{schema_version: "1", generated_at, min_bucket_samples, persistence: "ephemeral-memory", total_samples, buckets[]}`. |

## 4. Verified Model & Pack Catalog (`backend/app/data/`)

**Manifest v`2026.12.1`** (`models`, all `Q4_K_M`, KV `q8_0`, context `4096`, `ios` + `android`):

| Model ID | Size (bytes) | Est. RAM (MB) | License |
| --- | --- | --- | --- |
| `llama-3.2-1b-instruct-q4_k_m` | `807694464` | `1400` | `Llama-3.2-Community` |
| `gemma-3-1b-it-q4_k_m` | `815482880` | `1450` | `Gemma-Terms` |
| `qwen2.5-1.5b-instruct-q4_k_m` | `1117320704` | `1900` | `Apache-2.0` |
| `qwen2.5-3b-instruct-q4_k_m` | `2104932768` | `3200` | `Qwen-Research` |
| `phi-3.5-mini-instruct-q4_k_m` | `2393232640` | `3600` | `MIT` |

**Life Packs v`2026.12.1`:** `first-aid-emergency` (`18432000` B, `CC-BY-SA-4.0`), `student-formulas` (`12288000` B, `CC-BY-4.0`), `offline-basics` (`9437184` B, `MIT`).

## 5. Package Summaries

| Package | Stack (Exact Key Versions) | Entrypoints / Routes |
| --- | --- | --- |
| `backend/` | Python `3.12`, FastAPI `0.168.3`, Uvicorn `0.58.0`, Pydantic `2.14.4`, `slowapi` `0.1.10`, `cryptography` `51.0.1`, `rfc8785` `0.1.4` | `app/main.py` (`create_app`), `api/index.py` (Vercel), `scripts/sign_manifest.py` |
| `mobile/` | Expo `~57.0.34`, RN `0.86.3`, React `19.2.9`, `llama.rn` `0.13.0`, `expo-sqlite` `~57.0.6`, `react-native-mmkv` `4.3.2`, `@noble/ed25519` `3.3.0`, `canonicalize` `5.1.0` | `app/{_layout,index,onboarding,chat,models,profiles,settings,diagnostics}.js`, `modules/vedok-file-utils/`, `plugins/withNoBackup.js` |
| `web/` | Next.js `16.5.3`, React `19.3.1`, Tailwind `4.3.5`, TypeScript `^6.0.3`, Recharts `3.11.3` (`overrides.react-is: "19.3.1"`), `lucide-react` `1.94.0`, Vitest `5.1.2`, ESLint `10.17.0` | `src/app/page.tsx` (`/`), `src/app/benchmarks/page.tsx` (`/benchmarks`), `src/app/privacy/page.tsx` (`/privacy`) |

## 6. Runtime & Security Header Parity

| Header | `backend/` (`middleware.py`) | `backend/vercel.json` | `web/` (`next.config.ts`) |
| --- | --- | --- | --- |
| `X-Content-Type-Options` | `nosniff` | `nosniff` | `nosniff` |
| `X-Frame-Options` | `DENY` | `DENY` | `DENY` |
| `Referrer-Policy` | `no-referrer` | `no-referrer` | `no-referrer` |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=(), interest-cohort=()` | same | `camera=(), microphone=(), geolocation=(), browsing-topics=()` |
| `Content-Security-Policy` | `default-src 'none'; frame-ancestors 'none'` | via app middleware | `default-src 'self'`; `connect-src 'self' <apiOrigin>` |
