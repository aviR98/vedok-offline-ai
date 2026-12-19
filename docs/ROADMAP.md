# Vedok Offline AI — Roadmap

## Phase 1 — Architecture & Compatibility Verification (Done)
- Local skill audit (`fastapi`, `security-and-hardening`, `python-testing-patterns`, `expo-*`, `frontend-design`, `ui-ux-pro-max`, `web-design-guidelines`).
- Verified Python `3.12` / PyPI, Expo SDK 57 / RN `0.86`, and Next.js `16.5.3` / React `19.3.1` / Tailwind v4 dependency matrices.
- Defined API contracts, Ed25519 + RFC 8785 signing envelope, SQLite/MMKV schemas, RAM guard thresholds (50% warn / 60% block), and security/privacy checklists.

## Phase 2 — Foundation, CI, Backend MVP & Docs (Done, Verified)
- Root `.gitignore` (with `!ed25519_test_vector.json` & `!.env.example` exceptions), `.editorconfig`, and `.github/workflows/ci.yml` (`backend` active; `mobile`/`web` step-guarded until Phases 3–4).
- `backend/` FastAPI MVP:
  - Non-mutating Ed25519 + RFC 8785 signed `/v1/models/manifest` and `/v1/packs` (`first-aid-emergency`, `student-formulas`, `offline-basics`).
  - Zero-PII daily-salted HMAC-SHA256 `slowapi` limiter, prod docs disabled, strict CORS/headers, `max_body_size` (`16384` / `2048` / `0`).
  - Opt-in telemetry endpoint enforcing `extra="forbid"`, `strict=True`, `peak_ram_mb` (`64..65536`), manifest `model_id` allowlist (`422`), and k-anonymous summary (`median_peak_ram_mb`).
  - `scripts/sign_manifest.py` (`keygen` / `sign` / `verify`) and public-only cross-language test vector `backend/tests/fixtures/ed25519_test_vector.json`.
  - Dockerfile (non-root UID `10001`), `vercel.json`, `api/index.py`, `.env.example`.
- Verification passed: `ruff check .`, `ruff format --check .`, `pytest -v --strict-markers` (`48 passed`), strict `pip-audit` on runtime and dev requirements (`0` vulnerabilities), `sign_manifest verify`, secret/gitignore scan, and CI YAML parse.
- Living docs committed (`docs/ARCHITECTURE.md`, `docs/DECISIONS.md`, `docs/ROADMAP.md`) and pushed to `origin main`.

## Phase 3 — Mobile App MVP (Next — Awaiting `"approve"`)
- Scaffold `mobile/` on Expo SDK 57 (`expo@~57.0.0`, RN `0.86`, New Arch, Dev Builds / Prebuild).
- Implement `modules/vedok-file-utils/` (streaming 1 MB SHA-256 + iOS `NSURLIsExcludedFromBackupKey`) and `plugins/withNoBackup.js` (Android `allowBackup="false"`, `data_extraction_rules.xml`, `backup_rules.xml`).
- Implement `canonicalize` + `@noble/ed25519` v3 verification with a Jest parity test against `backend/tests/fixtures/ed25519_test_vector.json`.
- Implement HTTPS-only `ModelDownloader` (Ed25519 -> RAM/disk guard -> `.tmp` -> streaming SHA-256 -> atomic rename -> backup exclusion), `deviceGuard`, `InferenceService` (`llama.rn`, `MAX_TOKENS_CEILING = 1024`, `AppState` cancellation), SQLite + read-only `openPackReadOnly()`, MMKV v4 Nitro, and `expo-secure-store`.
- Implement `ThemeProvider`, 3 Family Profiles (incl. Kid Mode PIN lockout), Expo Router screens (Chat with streaming + safe native Markdown, Models/Packs, Profiles, Settings, hidden Diagnostics), ESLint/Prettier, and Jest suite.

## Phase 4 — Web Showcase, Docs & Final Verification (Planned)
- Build `web/` (Next.js `16.5.3`, Tailwind v4, TypeScript `^6.0.3`, Recharts v3 + `react-is` override):
  - `/` (landing, trust pillars, `RamChecker` wired to `GET /v1/models/manifest`, pack grid).
  - `/benchmarks` (live `GET /v1/telemetry/summary`, dynamic client charts + table fallback).
  - `/privacy` (static Play Data Safety & App Store Privacy Nutrition Label disclosures).
- Add Vitest + RTL test suite, security headers / CSP in `next.config.ts`, and portfolio-ready root `README.md`.
- Run full monorepo verification across `backend/`, `mobile/`, and `web/`.

## Post-MVP Backlog
- Rotate `vedok-ed25519-2026-01` to an offline HSM / protected release CI signing key and retire dev key.
- Replace in-memory `slowapi` and telemetry stores with shared Redis (`RATE_LIMIT_STORAGE_URI`) and durable Postgres (with `supabase-postgres-best-practices`) for multi-instance / Vercel production deployments.
- Migrate `mobile/` to Expo SDK 58+ (native `File.digest('SHA-256')`) once `llama.rn` migrates off `RCTCxxBridge` (`mybigday/llama.rn#384`).
- Configure EAS Build / Submit pipelines, App Store Privacy Nutrition Label & Play Data Safety submissions, and real-device benchmark runs.
