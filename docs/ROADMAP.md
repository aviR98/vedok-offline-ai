# Vedok Offline AI — Roadmap

## Phase 1 — Architecture & Compatibility Verification (Done)
- Audited skills, runtimes, and dependency compatibility (`Python 3.12`, Expo SDK `57` / RN `0.86`, Next.js `16.5.3` / React `19.3.1` / Tailwind v4).
- Defined API contracts, Ed25519 + RFC 8785 signing envelope, SQLite/MMKV schemas, and RAM guard thresholds (`<0.50` / `0.50–0.60` / `>=0.60`).

## Phase 2 — Foundation, CI, Backend MVP & Docs (Done — `7cfd590`)
- Root `.gitignore`, `.editorconfig`, `.github/workflows/ci.yml`.
- `backend/` FastAPI MVP: signed `/v1/models/manifest` & `/v1/packs`, zero-PII daily-salted HMAC `slowapi`, opt-in telemetry (`extra="forbid"`, `strict=True`, `min_bucket_samples=5`), `backend/scripts/sign_manifest.py`, `ed25519_test_vector.json`, `Dockerfile` (UID `10001`), `vercel.json`, `api/index.py`.
- 7 initial pytest modules in `backend/tests/` (`test_contracts.py`, `test_health.py`, `test_manifest.py`, `test_packs.py`, `test_security.py`, `test_signing.py`, `test_telemetry.py`); expanded to 10 modules with `test_sprint1_backend.py`, `test_sprint2_backend.py`, and `test_sprint3_backend.py` (79 tests passing), Ruff, strict `pip-audit`.

## Phase 3 — Mobile App MVP (Done — `1258ab2`)
- Expo SDK `~57.0.34`, RN `0.86.3`, New Architecture, Prebuild / Dev Builds (`mobile/app.config.js`).
- `modules/vedok-file-utils/` (`VedokFileUtilsModule.swift` + `VedokFileUtilsModule.kt`) for 1 MB streaming SHA-256 and iOS `NSURLIsExcludedFromBackupKey`.
- `plugins/withNoBackup.js` for Android `allowBackup="false"`, `usesCleartextTraffic="false"`, `data_extraction_rules.xml`, `backup_rules.xml`.
- Ed25519 verification (`canonicalize` + `@noble/ed25519` v3), HTTPS-only `ModelDownloader`, `deviceGuard`, `InferenceService` (`llama.rn`, `MAX_TOKENS_CEILING = 1024`), read-only `openPackReadOnly()` (`PRAGMA query_only = ON`), MMKV v4 Nitro, PBKDF2 `expo-secure-store` Kid Mode PIN.
- 3 Family Profiles, Expo Router screens (`index`, `onboarding`, `chat`, `models`, `profiles`, `settings`, `diagnostics`), 12 Jest test files in `mobile/__tests__/`.

## Phase 4 — Web Frontend, Root README & Verification (Done — `5652d37`)
- `web/`: Next.js `16.5.3` (App Router, Turbopack), React `19.3.1`, Tailwind CSS `4.3.5`, TypeScript `^6.0.3`, Recharts `3.11.3` (`overrides.react-is: "19.3.1"`), Vitest `5.1.2`.
- Routes: `/` (landing + 3 profiles + 3 packs + interactive `RamChecker`), `/benchmarks` (model registry + Recharts + `<5` sample empty state), `/privacy` (static SSG store policy).
- Security headers in `next.config.ts` (`CSP`, `DENY`, `nosniff`, `no-referrer`, `Permissions-Policy`); `TelemetryCharts.tsx` uses emitted CSS custom properties (`var(--color-*)`) matching `mobile/src/theme/colors.js`.
- Verified: ESLint (0 issues), `tsc --noEmit` (0 errors), `next build` (all routes static), Vitest (`7/7` files, `30/30` tests after Sprint 3), Playwright E2E (`web/e2e/vedok.spec.ts` covering home RAM checker, `/benchmarks` live telemetry summary, and `/privacy` store sections), `npm audit --audit-level=high` (0 vulnerabilities).
- Root `README.md` + CI parity verified; `web/next-env.d.ts` intentionally tracked (CI runs `typecheck` before `build`).

## Post-MVP Backlog
- Rotate `vedok-ed25519-2026-01` to an offline HSM / protected release CI key; retire dev key.
- Swap in-memory `slowapi` and telemetry stores for shared Redis (`RATE_LIMIT_STORAGE_URI`) and durable Postgres (multi-instance / Vercel production).
- ~~Add web dark-mode token overrides in `web/src/app/globals.css`~~ *(Done in Sprint 3 `FDE-W09`, with `color-scheme` and `prefers-reduced-motion` guard; matches `mobile/src/theme/colors.js` dark palette).*
- Migrate `mobile/` to Expo SDK 58+ (native `File.digest('SHA-256')`) once `llama.rn` drops `RCTCxxBridge` (`mybigday/llama.rn#384`).
- Add EAS Build / Submit workflows, real-device benchmark runs, and store Data Safety / Privacy Nutrition Label submissions.
