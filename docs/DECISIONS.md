# Vedok Offline AI — Architecture Decision Records

Concise ADRs capturing key technical and security decisions.

## ADR-001: Pin Expo SDK 57 (`RN 0.86`) over SDK 58 (`RN 0.88`)
- **Date:** `2026-12-19`
- **Status:** Accepted
- **Context:** `llama.rn@0.13.0` requires React Native New Architecture (mandatory since SDK 55) and supports RN `0.76–0.86`, but RN `0.87+` removed `RCTCxxBridge`, breaking iOS JSI initialization in `RNLlama.mm` (`mybigday/llama.rn#384`).
- **Decision:** Pin `mobile/` to Expo SDK `~57.0.0` (RN `0.86.x`, React `19.2.3`) using Prebuild / Dev Builds (not Expo Go).
- **Consequence:** Avoids blocking native iOS build failures. Forgoes SDK 58 native `File.digest('SHA-256')` until `llama.rn` migrates to `RCTTurboModuleWithJSIBindings` (handled via ADR-002).

## ADR-002: Local `modules/vedok-file-utils/` Expo Module for Streaming SHA-256 & iOS Backup Exclusion
- **Date:** `2026-12-19`
- **Status:** Accepted
- **Context:** In Expo SDK 57, `expo-crypto` supports only in-memory buffers (OOM on 1–4 GB GGUF weights) and `expo-file-system` lacks both `File.digest('SHA-256')` (SDK 58+) and `NSURLIsExcludedFromBackupKey`.
- **Decision:** Add a minimal local Expo Module (`mobile/modules/vedok-file-utils/`) exposing streaming 1 MB chunked SHA-256 hashing over file URIs and `setExcludedFromBackup(uri)` for iOS.
- **Consequence:** Constant low memory footprint when verifying multi-GB downloads and deterministic iCloud exclusion after startup and every atomic rename. Requires Dev Builds / Prebuild (already required by `llama.rn`).

## ADR-003: Non-Mutating Ed25519 + RFC 8785 Signed Envelopes on Manifest and Packs
- **Date:** `2026-12-19`
- **Status:** Accepted
- **Context:** Clients download model weights and Life Packs from external HTTPS hosts; tampering or catalog substitution would risk malicious payloads or corrupted SQLite DBs. Filtering `payload.models`/`payload.packs` server-side breaks detached signatures.
- **Decision:** Wrap both `GET /v1/models/manifest` and `GET /v1/packs` in identical envelopes (`schema_version`, `key_id`, `algorithm: "Ed25519"`, `canonicalization: "RFC8785"`, `signature`, `payload`, `filter`). Canonicalize `payload` with `rfc8785` (Python) and `canonicalize` (JS), verify via `@noble/ed25519` v3 on mobile, forbid floats/non-ASCII keys in signed payloads, and place query filter projections solely in unsigned `filter`.
- **Consequence:** Clients verify the exact signed payload byte-for-byte regardless of query parameters. Cross-language byte parity is locked to `backend/tests/fixtures/ed25519_test_vector.json`. Backend fails closed (`503`) if catalogs are missing or fail signature verification.

## ADR-004: Zero-PII Control Plane & Bounded Ephemeral Telemetry
- **Date:** `2026-12-19`
- **Status:** Accepted
- **Context:** Rate limiting and anonymous benchmark collection must never log/persist user IPs, allow PII injection, or expose in-memory telemetry to bucket-cardinality DoS.
- **Decision:** Use a custom `slowapi` key function computing `hmac.new(secret, f"{ip}:{utc_day}".encode(), sha256).hexdigest()[:32]` (no raw IP storage/logging; daily UTC salt breaks cross-day correlation). Enforce `extra="forbid"`, `strict=True`, `opt_in: Literal[True]`, `peak_ram_mb` (`64..65536`), `model_id` allowlist check against loaded `manifest.json` (`422` otherwise), `max_body_size=2048`, and k-anonymity (`min_bucket_samples=5`) on summaries. Surface `"persistence": "ephemeral-memory"`.
- **Consequence:** Strong privacy posture aligned with Play Data Safety and App Store Nutrition Labels. Multi-instance/serverless deployments (e.g., Vercel Fluid Compute or multi-worker Docker) require shared Redis (`RATE_LIMIT_STORAGE_URI`) and durable Redis/Postgres telemetry storage before production scale.

## ADR-005: `expo-sqlite` Read-Only Life Packs (`PRAGMA query_only = ON`) + MMKV v4 Nitro
- **Date:** `2026-12-19`
- **Status:** Accepted
- **Context:** `expo-sqlite` `SQLiteOpenOptions` exposes no `readOnly` flag (`enableChangeListener`, `useNewConnection` only). `react-native-mmkv` v4 rewrote storage onto Nitro Modules (`new MMKV()` and `.delete()` removed).
- **Decision:** Open downloaded Life Pack SQLite files exclusively through `openPackReadOnly()`, which immediately executes `PRAGMA query_only = ON;`. Use `react-native-mmkv` v4 `createMMKV()` and `.remove()` for non-sensitive preferences (never storing PINs, prompts, or chat history).
- **Consequence:** Prevents accidental mutation of signed Life Pack databases at the SQLite engine level and stays compatible with RN 0.86 New Architecture.

## ADR-006: `web/` on TypeScript `^6.0.3`, Tailwind v4, and Recharts v3 (`react-is` Override)
- **Date:** `2026-12-19`
- **Status:** Accepted
- **Context:** TypeScript `7.x` (Go rewrite) shipped without the JS programmatic compiler API, breaking `typescript-eslint` unless aliased with `npm:@typescript/typescript6`. Recharts v3 treats `react-is` as a peer dependency requiring exact alignment with React 19.
- **Decision:** Build `web/` with Next.js `16.5.3`, React `19.3.1`, Tailwind CSS `4.3.5` (`@tailwindcss/postcss`, CSS-first `@theme inline`), TypeScript `^6.0.3` (avoiding v7-removed `tsconfig` flags), Recharts `3.11.3` with npm `"overrides": { "react-is": "19.3.1" }`, and client-only dynamic chart imports (`ssr: false`).
- **Consequence:** Typed API client and clean ESLint 10 + Vitest 5 pipeline with no dual-compiler aliasing hack or blank React 19 charts.

## ADR-007: Defense-in-Depth HTTPS-Only `download_url` in `ModelDownloader`
- **Date:** `2026-12-19`
- **Status:** Accepted
- **Context:** Backend Pydantic schemas validate `download_url` against `^https://[^\s]+$`, but mobile clients should not blindly trust transport URLs even inside parsed manifests.
- **Decision:** Explicitly reject any non-`https://` `download_url` inside `mobile/src/services/ModelDownloader.js` before opening a download task.
- **Consequence:** Eliminates accidental plaintext HTTP downgrade or non-HTTP URI handling even if a manifest fixture or test override is misconfigured.

## ADR-008: OS Cloud Backup Exclusion for On-Device Data
- **Date:** `2026-12-19`
- **Status:** Accepted
- **Context:** Offline-first privacy guarantees fail if Android Auto Backup or iCloud Drive silently syncs SQLite chat history, downloaded model weights, or preferences to cloud storage.
- **Decision:** Implement `mobile/plugins/withNoBackup.js` (`@expo/config-plugins`) setting Android `android:allowBackup="false"`, `res/xml/data_extraction_rules.xml` (API 31+), and `res/xml/backup_rules.xml` (API <31); call `vedok-file-utils.setExcludedFromBackup(uri)` on iOS at startup and after every atomic move/recreation; store Keychain items with `AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY`.
- **Consequence:** Keeps all user data strictly device-local and satisfies Play Data Safety / App Store zero-cloud-storage claims.

## ADR-009: Repo-Local Git Identity & Isolated SSH Remote Alias
- **Date:** `2026-12-19`
- **Status:** Accepted
- **Context:** This repository belongs to a personal GitHub account separate from the machine's global Git identity/SSH configuration.
- **Decision:** Pin repo-local `user.name = Avinash R`, `user.email = contact.avinashr98@gmail.com`, and remote `origin = git@github-personal:aviR98/vedok-offline-ai.git` (`aviR98` SSH host alias), leaving global `~/.gitconfig` untouched.
- **Consequence:** Commits and pushes attribute accurately and authenticate against the intended account with zero side effects on other repos.

## ADR-010: Web Security Headers, CSS Token Props & Tracked `next-env.d.ts`
- **Date:** `2026-12-19`
- **Status:** Accepted
- **Context:** Static SSG `/privacy` must stay free of per-request middleware nonces, Recharts props need exact palette parity with `mobile/src/theme/colors.js`, and `.github/workflows/ci.yml` runs `npm run typecheck` before `npm run build`.
- **Decision:** Enforce `Referrer-Policy: no-referrer`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Permissions-Policy`, and origin-scoped `CSP` (`connect-src 'self' <NEXT_PUBLIC_API_BASE_URL>`) in `web/next.config.ts`; reference emitted `var(--color-*)` tokens in `TelemetryCharts.tsx`; keep `web/next-env.d.ts` tracked in Git.
- **Consequence:** Zero-tracker SSG build with matching backend/web privacy headers, clean token parity, and deterministic CI typechecking before `next build`.
