# Vedok Offline AI (`vedok-offline-ai`)

![Python 3.12](https://img.shields.io/badge/Python-3.12-3776AB?logo=python&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-Control_Plane-009688?logo=fastapi&logoColor=white)
![Expo SDK 57](https://img.shields.io/badge/Expo-SDK_57_/_RN_0.86-000020?logo=expo&logoColor=white)
![Next.js 16](https://img.shields.io/badge/Next.js-16_/_TS_6-000000?logo=nextdotjs&logoColor=white)
![Verified Tests](https://img.shields.io/badge/Tests-111_Passed-16A34A)
![Crypto](https://img.shields.io/badge/Integrity-Ed25519_+_RFC_8785-0F6A4F)
![Privacy](https://img.shields.io/badge/Privacy-Zero--PII_|_k%E2%89%A55_|_No--Backup-1E293B)

**Repository:** [`aviR98/vedok-offline-ai`](https://github.com/aviR98/vedok-offline-ai)

Vedok Offline AI executes quantized open-weight LLMs locally on iOS and Android devices through `llama.rn`, keeping prompts, completions, and chat history strictly on-device with zero user accounts. A hardened FastAPI control plane (`backend/`) serves Ed25519-signed, RFC 8785 canonicalized model and Life Pack catalogs plus strictly opt-in, k-anonymous (`sample_count >= 5`) benchmark telemetry behind daily-salted HMAC rate limiting. A Next.js 16 web app (`web/`) exposes a live RAM compatibility checker, benchmark dashboard, and store-aligned privacy page enforced by strict CSP headers and Playwright E2E tests against the live API. Monorepo quality and supply-chain integrity are gated by Husky + `lint-staged`, secret scanning, cross-stack schema contract tests, and a 7-job GitHub Actions CI pipeline.

## Live Deployments

| Surface | URL | Verified Routes / Status |
| --- | --- | --- |
| **Backend API (`vedok-api`)** | [`https://vedok-api.vercel.app`](https://vedok-api.vercel.app) | `/health`, `/v1/models/manifest`, `/v1/packs` |
| **Web Frontend (`vedok-web`)** | [`https://vedok-web.vercel.app`](https://vedok-web.vercel.app) | `/`, `/benchmarks`, `/privacy` |
| **Android APK (`v1.0.0`)** | [GitHub Release `v1.0.0`](https://github.com/aviR98/vedok-offline-ai/releases/tag/v1.0.0) | `vedok-v1.0.0-android-arm64-v8a.apk` (`65.66 MiB`) + `SHA256SUMS.txt` |
| **Life Packs (`packs-v2026.12.1`)** | [GitHub Release `packs-v2026.12.1`](https://github.com/aviR98/vedok-offline-ai/releases/tag/packs-v2026.12.1) | 3 signed SQLite packs (`36 KiB` each) |

## End-to-End System Architecture

```mermaid
flowchart LR
  subgraph DevSecOps["CI & DevSecOps Trust Boundary"]
    KEY["Offline Ed25519 Signing Key"] -->|"RFC 8785 JCS sign (offline CLI)"| CAT["Signed manifest.json & packs.json"]
    HOOKS["Husky pre-commit + lint-staged"] -->|"ruff / eslint / prettier / check_secrets.py"| CI["GitHub Actions ci.yml (7 jobs)"]
    CTEST["test_contracts.py"] -.->|"schema parity across Py / TS / JS"| CI
  end

  subgraph Backend["Backend Control Plane (backend/ - FastAPI 0.168.3)"]
    API["FastAPI App (non-root UID 10001)"]
    MW["SecurityHeadersMiddleware + CORS allowlist"]
    LIM["SlowAPI + daily-salted HMAC-SHA256 key"]
    STORE["InMemoryTelemetryStore (k >= 5, bounded)"]
    API --> MW
    API --> LIM
    API --> STORE
  end

  subgraph Web["Web App (web/ - Next.js 16.5.3)"]
    HOME["/ RAM Checker (RamChecker.tsx)"]
    BENCH["/benchmarks (Recharts + k>=5 empty state)"]
    PRIV["/privacy (SSG Play & Apple Data Safety)"]
  end

  subgraph Mobile["Mobile Offline Runtime (mobile/ - Expo 57 / RN 0.86.3)"]
    VERIFY["cryptoVerify.js (pinned Ed25519 key_id)"]
    DL["ModelDownloader + deviceGuard (RAM/disk)"]
    NATIVE["vedok-file-utils (1 MiB SHA-256 + iOS no-backup)"]
    LLM["InferenceService (llama.rn, q8_0 KV, n_predict<=1024)"]
    SQL["vedok.db (WAL) + Life Packs (PRAGMA query_only=ON)"]
    SEC["MMKV v4 prefs + SecureStore PBKDF2 Kid PIN"]
    UI["Screens + SafeMarkdown (no WebView) + 45ms TokenFlushBuffer"]
    VERIFY --> DL
    DL --> NATIVE
    NATIVE --> SQL
    SQL --> LLM
    LLM --> UI
    SEC --> UI
  end

  CAT -->|"verified at startup (fail-closed 503)"| API
  HOME -->|"GET /v1/models/manifest?ram_mb=..."| MW
  BENCH -->|"GET /v1/telemetry/summary"| MW
  MW -->|"HTTPS + pinned key_id envelope"| VERIFY
  UI -.->|"opt_in=true, POST /v1/telemetry/benchmarks (<=2048 B, 10/min)"| LIM
```

## Real-World FDE Problems Solved

| # | Real-World FDE Problem | Production Failure Mode | Architectural Solution | Key Code Artifacts |
| --- | --- | --- | --- | --- |
| 1 | Model & pack supply-chain tampering | MITM swap, corrupted multi-GB `.gguf` download, or silent catalog drift boots poisoned/broken weights | Fail-closed startup (`503` on invalid signature), detached Ed25519 over RFC 8785 canonical JSON with pinned `key_id` (`vedok-ed25519-2026-01`), HTTPS-only URL check, `.tmp` download with native 1 MiB chunked SHA-256 before atomic move | `backend/app/signing.py`, `backend/app/services/catalog.py`, `mobile/src/utils/cryptoVerify.js`, `mobile/src/services/ModelDownloader.js`, `mobile/modules/vedok-file-utils/` |
| 2 | OS cloud backup & cleartext leakage | Chat history, PIN metadata, or GB-scale weights silently sync to Google Drive/iCloud backups or transmit over HTTP | Android config plugin injects `android:allowBackup="false"`, `android:usesCleartextTraffic="false"`, `data_extraction_rules.xml`, and `backup_rules.xml`; iOS sets `NSURLIsExcludedFromBackupKey`; Secure Store uses `AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY` | `mobile/plugins/withNoBackup.js`, `mobile/app.config.js`, `mobile/modules/vedok-file-utils/ios/VedokFileUtilsModule.swift`, `mobile/src/utils/securePin.js` |
| 3 | OOM kills & UI stutter on budget phones | OS terminates app on oversized models, full-context KV cache exhausts RAM, or per-token updates thrash `FlashList` | Shared RAM thresholds (`<50%` ok, `50–60%` warn, `>=60%` hard block), disk guard (`1.25× size + 256 MiB`), `q8_0` KV cache, `n_ctx <= 4096`, `n_predict <= 1024`, `n_gpu_layers: 0`, `AppState` background cancel, and `45 ms` batched token flushes | `backend/app/services/catalog.py`, `mobile/src/utils/deviceGuard.js`, `web/src/lib/ramGuard.ts`, `mobile/src/services/InferenceService.js`, `mobile/src/components/TokenFlushBuffer.js` |
| 4 | Prompt/Markdown XSS, phishing links & RAG mutation | Offline LLM output triggers WebView XSS, silent malicious link navigation, or accidental writes to reference databases | Zero-WebView / zero-`eval` native Markdown renderer with confirmation alert on every `http`/`https` link; Life Packs open on a dedicated connection with `PRAGMA query_only = ON;`; FTS5/BM25 queries sanitized to `<=8` alphanumeric tokens with parameterized SQL | `mobile/src/components/SafeMarkdown.js`, `mobile/src/storage/sqlite.js`, `mobile/src/services/PackSearchService.js` |
| 5 | Telemetry PII leakage & API abuse | Unbounded POST bodies, echoed validation errors, raw client IP logs, or small-bucket re-identification expose users | `opt_in: Literal[True]`, `ConfigDict(extra="forbid", strict=True)`, `max_body_size=2048`, `10/minute` SlowAPI limit keyed by daily-salted HMAC-SHA256, coarse RAM buckets (`<4GB` to `12GB+`), `sample_count < 5` suppression, stripped 422 payloads in prod, `--no-server-header --no-access-log` | `backend/app/schemas/telemetry.py`, `backend/app/limiter.py`, `backend/app/middleware.py`, `backend/app/services/telemetry_store.py`, `mobile/src/services/TelemetryService.js` |
| 6 | Cross-stack schema & UI-style drift | Field renames silently break mobile/web parsers, or ad-hoc inline styles erode theme contrast across Elder/Dark modes | Automated contract tests assert exact key parity across FastAPI Pydantic models, Web TS interfaces, and Mobile JS payloads; ESLint `no-restricted-syntax` blocks inline `*Style={{}}` and array/callback object literals; memoized `createStyles(theme)` enforces theme tokens | `backend/tests/test_contracts.py`, `mobile/eslint.config.js`, `mobile/src/theme/`, `web/src/lib/types.ts`, `web/eslint.config.mjs` |
| 7 | Shared-device child safety & PIN brute force | Kid Mode exited trivially or PIN compromised via weak hashing / unlimited retries | 4–8 digit parent PIN hashed with PBKDF2-SHA256 (`100,000` iterations, 16-byte random salt, 32-byte digest), constant-time hex comparison, exponential lockout (`30 s` to `15 min` after `5` failed attempts) in device-only Secure Store | `mobile/src/utils/securePin.js`, `mobile/src/components/PinModal.js`, `mobile/src/screens/ProfilesScreen.js` |

## Complete Tech Stack & Engineering Standards

| Layer | Technologies & Standards |
| --- | --- |
| **Mobile Client (`mobile/`)** | Expo SDK `~57.0.34`, React Native `0.86.3`, React `19.2.9`, `expo-router` `~57.0.32`, `llama.rn` `0.13.0` (`q8_0` KV cache, `n_gpu_layers: 0`, `use_mlock: false`), `@shopify/flash-list` `2.0.2`, `react-native-marked` `8.4.0`, Android `minSdkVersion: 26`, iOS `deploymentTarget: '16.4'`, package/bundle `app.vedok.offlineai`, custom local Expo Module `vedok-file-utils` (Swift `CryptoKit` / Kotlin `MessageDigest`, `1_048_576`-byte chunks) |
| **Mobile Crypto & Storage** | `@noble/ed25519` `3.3.0`, `@noble/hashes` `2.5.1` (SHA-512 & PBKDF2-SHA256), `canonicalize` `5.1.0` (RFC 8785), `expo-crypto` `~57.0.4`, `expo-sqlite` `~57.0.6` (`WAL`, `foreign_keys = ON`, `PRAGMA query_only = ON;` for packs), `react-native-mmkv` `4.3.2` (`vedok-prefs`), `expo-secure-store` `~57.0.4` (`AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`) |
| **Backend Control Plane (`backend/`)** | Python `3.12.16` (`python:3.12-slim` multi-stage Docker, non-root `USER 10001:10001`, `--workers 1 --no-server-header --no-access-log`), FastAPI `0.168.3` (`docs_url`/`redoc_url`/`openapi_url` disabled in prod, `max_body_size=16384`), Uvicorn `0.58.0`, Pydantic `2.14.4` (`extra="forbid"`, `strict=True`), `pydantic-settings` `2.16.4`, SlowAPI `0.1.10`, `cryptography` `51.0.1` (Ed25519), `rfc8785` `0.1.4`; Vercel Python entrypoint (`api/index.py`, `vercel.json`) |
| **Web App (`web/`)** | Next.js `16.5.3` (App Router, `reactStrictMode: true`, `poweredByHeader: false`), React `19.3.1`, TypeScript `^6.0.3` (`strict: true`, `@typescript-eslint/no-explicit-any: error`), Tailwind CSS `4.3.5`, Recharts `3.11.3`, `lucide-react` `1.94.0`; `Content-Security-Policy` (`default-src 'self'`, `frame-ancestors 'none'`, `connect-src 'self' <apiOrigin>`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy` |
| **Data & Catalog Formats** | Detached Ed25519 envelopes (`schema_version: "1"`, `algorithm: "Ed25519"`, `canonicalization: "RFC8785"`, no floats / ASCII keys); 5 models (`llama-3.2-1b-instruct-q4_k_m`, `gemma-3-1b-it-q4_k_m`, `qwen2.5-1.5b-instruct-q4_k_m`, `qwen2.5-3b-instruct-q4_k_m`, `phi-3.5-mini-instruct-q4_k_m`); 3 Life Packs (`first-aid-emergency`, `student-formulas`, `offline-basics`); thread-safe bounded `InMemoryTelemetryStore` (`max_buckets=256`, `max_samples_per_bucket=500`, `min_bucket_samples=5`) |
| **QA, Linting & DevSecOps** | Ruff `0.17.7` (`E, F, I, B, UP, S, C4, ASYNC, SIM, RUF`), `pytest` `9.2.0` (`--strict-markers`), `httpx` `0.29.0`, `pip-audit` `2.10.1`, ESLint `^9.39.5` (mobile) & `10.17.0` (web), Prettier `^3.5.3` / `3.10.3`, Jest `~29.7.0`, Vitest `5.1.2`, Playwright `^1.66.1`, Maestro (`4` YAML flows), Husky `^9.1.7`, `lint-staged` `^17.7.0`, `scripts/check_secrets.py` / Gitleaks (`gitleaks/gitleaks-action@v2`), GitHub Actions `.github/workflows/ci.yml` (`7` jobs) |

## Verified Quality Gates & Test Coverage

| Package / Gate | Command | Verified Result |
| --- | --- | --- |
| **Backend Lint & Format** | `cd backend && .venv/bin/ruff check . && .venv/bin/ruff format --check .` | PASS — `0` issues, `32` files formatted |
| **Backend Unit, Security & Contracts** | `cd backend && ENV=test .venv/bin/pytest -q` | PASS — `52` passed (`test_telemetry`: 21, `test_security`: 10, `test_signing`: 6, `test_manifest`: 5, `test_packs`: 4, `test_contracts`: 4, `test_health`: 2; 1 Starlette `httpx2` warning) |
| **Backend Supply-Chain Audit** | `cd backend && DYLD_LIBRARY_PATH=/opt/homebrew/opt/expat/lib .venv/bin/pip-audit -r requirements.txt --strict && ... -r requirements-dev.txt --strict` | PASS — `0` known vulnerabilities (both runtime & dev) |
| **Mobile Lint & Style Enforcement** | `cd mobile && npm run lint && grep -rnE "style=\{\{|Style=\{\{|Style=\{\[[^\]]*\{" src app` | PASS — `0` ESLint errors, `0` inline style object hits |
| **Mobile Format** | `cd mobile && npx prettier --check "src/**/*.{js,jsx}" "app/**/*.{js,jsx}"` | PASS — all files formatted cleanly |
| **Mobile Unit Tests** | `cd mobile && npm test -- --ci --silent` | PASS — `12` suites / `42` tests passed |
| **Mobile Expo Public Config** | `cd mobile && npx expo config --type public` | PASS — `OK` |
| **Mobile Dependency Audit** | `cd mobile && npm audit --audit-level=high` | FAIL locally — `400 Bad Request` (`Invalid package tree` on legacy npm audit endpoint); rebuild lockfile / verify in CI |
| **Mobile Maestro E2E Flows** | `maestro test mobile/.maestro/` (`4` flows) | `[Requires emulator/device — run locally to verify]` |
| **Mobile Android Prebuild Gate** | `cd mobile && CI=1 npx expo prebuild --platform android --no-install` + manifest XML check | `[Runs in CI job mobile-prebuild-check on native changes]` |
| **Web Lint & Typecheck** | `cd web && npm run lint && npm run typecheck` | PASS — `0` ESLint errors, `0` TypeScript errors |
| **Web Production Build** | `cd web && npm run build` | PASS — `4` static prerendered routes (`/`, `/_not-found`, `/benchmarks`, `/privacy`) |
| **Web Unit Tests** | `cd web && npm run test:run` | PASS — `4` files / `14` tests passed |
| **Web + Backend E2E (Playwright)** | `cd web && npm run test:e2e` | PASS — `3` Chromium specs passed (`5.3s`) against live FastAPI on `127.0.0.1:8000` |
| **Web Dependency Audit** | `cd web && npm audit --audit-level=high` | PASS — `0` vulnerabilities |
| **Repository Secret Scan** | `backend/.venv/bin/python scripts/check_secrets.py --all` | PASS — `OK (176 file(s) checked)` |
| **Cross-Stack Contract Tests** | `backend/.venv/bin/pytest backend/tests/test_contracts.py -q` | PASS — `4` passed |

## Quickstart & Local Verification

> **Runtime prerequisites:** Python `3.12`, Node.js `22.22.3`, npm `10.9.8`. `mobile/` uses native modules (`llama.rn`, `expo-sqlite`, `react-native-mmkv`, `vedok-file-utils`) and requires an Expo dev build rather than Expo Go for device inference.

### 1. Backend Control Plane (`backend/`)

```bash
cd backend
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env

# Run locally (privacy-safe: suppresses server header and access logs)
uvicorn app.main:app --reload --no-server-header --no-access-log

# Quality gates
ruff check .
ruff format --check .
ENV=test pytest -v --strict-markers
pip-audit -r requirements.txt --strict --progress-spinner off
pip-audit -r requirements-dev.txt --strict --progress-spinner off
```

> **macOS Homebrew Python 3.12:** Prefix `pip-audit` with `DYLD_LIBRARY_PATH=/opt/homebrew/opt/expat/lib` if system `/usr/lib/libexpat.1.dylib` lacks `_XML_SetAllocTrackerActivationThreshold`. Set `RATE_LIMIT_SECRET` (>=32 chars) and `RATE_LIMIT_STORAGE_URI` (e.g., `rediss://...`) for production multi-worker deployments; current bundled keys in `backend/app/data/public_keys.json` are MVP keys and must be rotated before production.

### 2. Mobile Offline Client (`mobile/`)

```bash
cd mobile
npm ci
cp .env.example .env   # EXPO_PUBLIC_API_BASE_URL=https://vedok-api.vercel.app

# Quality gates
npm run lint
npx prettier --check "src/**/*.{js,jsx}" "app/**/*.{js,jsx}"
npm test -- --ci --silent
npx expo config --type public
```

### 3. Web App & E2E (`web/`)

```bash
cd web
npm ci
cp .env.example .env.local   # NEXT_PUBLIC_API_BASE_URL=http://localhost:8000

# Run locally (backend should be listening on :8000 for live data)
npm run dev

# Quality gates (test:e2e auto-starts FastAPI :8000 + Next.js :3000)
npm run lint
npm run typecheck
npm run build
npm run test:run
npm run test:e2e
npm audit --audit-level=high
```

### 4. Root Pre-Commit & Secret Scanning

```bash
npm install   # Installs Husky + lint-staged hooks
npm run check:secrets
npm run check:contracts
```

### 5. Core API Endpoints Reference

| Method | Endpoint | Rate Limit / Body Cap | Purpose |
| --- | --- | --- | --- |
| `GET` | `/health` | No rate limit / `0` B (`Cache-Control: no-store`) | Reports API version, env, and verified catalog/key status (`ok` / `degraded`) |
| `GET` | `/v1/models/manifest` | `60/minute` / `0` B (`Cache-Control: public, max-age=300`) | Returns unmodified Ed25519-signed model catalog + optional `ram_mb`/`platform` filter projection (`503` if catalog invalid) |
| `GET` | `/v1/packs` | `60/minute` / `0` B (`Cache-Control: public, max-age=300`) | Returns unmodified Ed25519-signed Life Packs catalog + optional `platform`/`category` filter projection (`503` if catalog invalid) |
| `POST` | `/v1/telemetry/benchmarks` | `10/minute` / `2048` B (`Cache-Control: no-store`) | Accepts strictly allowlisted opt-in (`opt_in: true`) anonymous benchmark; returns `202` `{"accepted": true}` (`422` on unknown `model_id` or extra fields) |
| `GET` | `/v1/telemetry/summary` | `60/minute` / `0` B (`Cache-Control: public, max-age=60`) | Returns k-anonymous aggregated median/P25/P75 throughput, TTFT, and peak RAM (`sample_count >= 5` only) |

## Engineering & Repository Standards Followed

1. **Security & Privacy by Default**
   - Zero accounts, zero cloud chat sync, and strict OS backup exclusions enforced in `mobile/plugins/withNoBackup.js`, `mobile/modules/vedok-file-utils/ios/VedokFileUtilsModule.swift`, and `mobile/src/utils/securePin.js` (`AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`).
   - Backend strips `server`/`x-powered-by` headers, disables OpenAPI routes in production (`ENV=production`), rejects wildcard CORS (`*`), enables HSTS only in production (`max-age=63072000; includeSubDomains; preload`), and hashes rate-limit client IPs with daily-salted HMAC-SHA256 (`backend/app/limiter.py`).

2. **Separation of Concerns & Design Tokens**
   - Mobile screens enforce `StyleSheet.create` + `useMemo(() => createStyles(theme), [theme])` with colocated `*.styles.js` files (>60 lines) and theme tokens under `mobile/src/theme/{colors,typography,metrics}.js`; `no-console` is banned outside `mobile/src/utils/logger.js` (`warn`/`error` only).
   - Web components use Tailwind CSS v4 utilities with strict TypeScript (`strict: true`, `@typescript-eslint/no-explicit-any: error`, `no-console` allowing `warn`/`error` only), reserving inline `style` solely for the runtime RAM progress bar width in `web/src/components/RamChecker.tsx`.

3. **Boundary Validation & Defense-in-Depth**
   - Backend enforces `ConfigDict(extra="forbid", strict=True)` on `BenchmarkSubmission`, `extra="forbid"` on catalog payload/entry schemas, native FastAPI `max_body_size` caps (`16384` B global, `2048` B telemetry, `0` B on GET routes), and fail-closed `503` responses when Ed25519 verification fails.
   - Mobile double-validates HTTPS-only URLs, SHA-256 hex format, Ed25519 signatures, disk/RAM guardrails, FTS5 query tokens, and user confirmation before opening external links from Markdown output.

4. **Automated Pre-Commit & CI Governance**
   - `.husky/pre-commit` runs `lint-staged.config.mjs` (scoped Ruff, ESLint, Prettier) plus `gitleaks protect --staged --redact --verbose` (falling back to `scripts/check_secrets.py`).
   - `.github/workflows/ci.yml` executes 7 jobs: `secret-scan`, `changes`, `backend`, `mobile`, `web`, conditional `web-e2e` (Playwright against live FastAPI), and conditional `mobile-prebuild-check` (Expo Android prebuild + `AndroidManifest.xml` no-backup assertion).

## Repository Structure

```plaintext
vedok-offline-ai/
├── .agents/skills/             # Repo checklists (coding-standards/, token-saver/)
├── .github/workflows/ci.yml    # 7-job CI pipeline (Gitleaks, changes, backend, mobile, web, E2E, prebuild)
├── .husky/pre-commit           # lint-staged + gitleaks / check_secrets.py hook
├── backend/                    # Python 3.12 FastAPI control plane (non-root Docker + Vercel)
│   ├── api/index.py            # Vercel serverless ASGI entrypoint
│   ├── app/
│   │   ├── data/               # Signed manifest.json, packs.json, public_keys.json, payloads
│   │   ├── routers/            # health, models, packs, telemetry endpoints
│   │   ├── schemas/            # Pydantic v2 models (extra="forbid")
│   │   ├── services/           # catalog.py (fail-closed loader), telemetry_store.py (k>=5)
│   │   ├── config.py           # Env-validated Settings (CORS, caps, keyring)
│   │   ├── limiter.py          # SlowAPI + daily-salted HMAC-SHA256 rate-limit keys
│   │   ├── main.py             # App factory, middleware, route registration
│   │   ├── middleware.py       # Security headers, zero-PII logs, sanitized error handlers
│   │   └── signing.py          # Ed25519 + RFC 8785 (JCS) canonical signing & verification
│   ├── scripts/sign_manifest.py # Offline catalog signing CLI
│   ├── tests/                  # 52 pytest tests across 7 files (incl. 4 cross-stack contracts)
│   ├── Dockerfile              # Multi-stage python:3.12-slim runtime (UID 10001)
│   ├── pyproject.toml          # Ruff (E,F,I,B,UP,S,C4,ASYNC,SIM,RUF) & pytest config
│   ├── requirements.txt        # Pinned runtime deps (7 packages)
│   ├── requirements-dev.txt    # Pinned dev/audit deps (ruff, pytest, httpx, pip-audit)
│   └── vercel.json             # Vercel routes & security headers
├── docs/                       # ARCHITECTURE.md, DECISIONS.md, ROADMAP.md, WORKFLOWS.md
├── mobile/                     # Expo SDK 57 / RN 0.86.3 offline AI client
│   ├── .maestro/               # 4 Maestro mobile E2E flows (emulator/device)
│   ├── __tests__/              # 42 Jest unit tests across 12 suites
│   ├── app/                    # Expo Router routes (_layout, index, chat, onboarding, etc.)
│   ├── modules/vedok-file-utils/ # Native Swift/Kotlin 1 MiB SHA-256 + iOS no-backup module
│   ├── plugins/withNoBackup.js # Android allowBackup=false, cleartext=false & XML rules plugin
│   ├── src/
│   │   ├── components/         # AppButton, ChatBubble, DisclaimerBanner, PinModal, SafeMarkdown, etc.
│   │   ├── config/             # api.js, pinnedKeys.js, profiles.js (Standard/Elder/Kid)
│   │   ├── context/            # AppContext.js (offline boot, model/pack state)
│   │   ├── screens/            # 6 screens + colocated *.styles.js factories
│   │   ├── services/           # Catalog, Inference (llama.rn), ModelDownloader, PackSearch, Telemetry
│   │   ├── storage/            # mmkv.js (prefs), sqlite.js (WAL + query_only packs)
│   │   ├── theme/              # ThemeProvider, colors, metrics, typography (1.35x Elder scale)
│   │   └── utils/              # cryptoVerify, deviceGuard, formatters, logger, securePin
│   ├── app.config.js           # Expo config (minSdk 26, iOS 16.4, plugins)
│   └── eslint.config.js        # Strict flat config blocking inline style objects & console.*
├── scripts/
│   ├── check_secrets.py        # Fallback staged/full secret scanner (176 files checked)
│   └── lint_subproject.mjs     # lint-staged runner scoped to mobile/ and web/
├── web/                        # Next.js 16.5.3 web app & RAM checker
│   ├── e2e/vedok.spec.ts       # 3 Playwright Chromium E2E specs against live FastAPI
│   ├── src/
│   │   ├── __tests__/          # 14 Vitest tests across 4 files
│   │   ├── app/                # /, /benchmarks, /privacy routes + layout/globals.css
│   │   ├── components/         # RamChecker, BenchmarksView, TelemetryCharts, header/footer
│   │   └── lib/                # api.ts, fallbackData.ts, ramGuard.ts, types.ts
│   ├── eslint.config.mjs       # Strict TS rules (no any, no unused vars, no console.log)
│   ├── next.config.ts          # CSP, X-Frame-Options, nosniff, Referrer- & Permissions-Policy
│   └── playwright.config.ts    # Auto-starts FastAPI :8000 & Next.js :3000 for E2E
├── lint-staged.config.mjs      # Per-subproject staged lint/format routing
├── package.json                # Root Husky + lint-staged helper scripts
└── SECURITY.md                 # Vulnerability reporting & threat model
```

## Documentation

| File | Scope |
| --- | --- |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Trust boundaries, API contracts, RAM thresholds, catalog specs |
| [docs/WORKFLOWS.md](docs/WORKFLOWS.md) | CI jobs, Ed25519 signing CLI, local/deploy flows |
| [docs/DECISIONS.md](docs/DECISIONS.md) | Architecture Decision Records (`ADR-001`–`ADR-010`) |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Completed phases and post-MVP backlog |
| [backend/README.md](backend/README.md) | FastAPI layout, env vars, endpoints, verification |
| [mobile/README.md](mobile/README.md) | Expo SDK 57 layout, native module, backup plugin, storage |
| [web/README.md](web/README.md) | Next.js 16 layout, routes, security headers, CSS tokens |
| [SECURITY.md](SECURITY.md) | Vulnerability reporting, threat model, release checklist |

## License

See [LICENSE](LICENSE).
