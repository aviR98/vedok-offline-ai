# Vedok Offline AI — System Audit & FDE Remediation Plan

**Date:** 2026-12-20
**Scope:** `backend/`, `mobile/`, `web/`, `ops/CI` (`.github/`, `scripts/`, root)
**Status:** `RESOLVED` — All 54 audit findings remediated across Sprints 1–3 (final monorepo verification pending release gate).
**Note:** Supersedes deleted duplicate `audit-reports/2026-12-20-mobile-ui-ux-gap-audit.md` (38-screen spec folded below).

---

## 1. Executive Risk Matrix

| Layer | P0 Field Blocker | P1 High | P2 Scale/Polish | Total | Resolved |
| :--- | :---: | :---: | :---: | :---: | :---: |
| `backend/` | 5 | 9 | 4 | 18 | 18/18 |
| `mobile/` | 11 | 3 | 1 | 15 | 15/15 |
| `web/` | 2 | 6 | 3 | 11 | 11/11 |
| `ops/CI` | 2 | 6 | 2 | 10 | 10/10 |
| **Total** | **20** | **24** | **10** | **54** | **54/54** |

---

## 2. Architecture Guardrails (Mobile Compatibility)

- **Drawer shell:** Lock `expo-router/drawer` (`react-native-gesture-handler` only). Do NOT install `@react-navigation/drawer`.
- **Sheets & modals:** Lock Expo Router `presentation: 'formSheet'` or custom `AppSheet` modal. `@gorhom/bottom-sheet` is banned under `react-native-reanimated: 4.5.1` + `react-native-worklets: 0.10.1` (`mobile/package.json` `overrides`).
- **Styling invariant:** Keep `mobile/src/theme/{colors,typography,metrics}.js`, `StyleSheet.create`, zero inline styles, `44dp` standard / `56dp` Elder touch targets, and `isReduceMotionEnabled` checks.

---

## 3. FDE Problem Backlog (Grouped by Layer)

### Backend (`backend/`)

- **`[FDE-B01 | P0]` Placeholder catalog SHA-256 hashes & estimated sizes** — **Resolved (S1)**
- **Field Scenario:** Mobile client downloads `.gguf`/`.sqlite`, fails SHA-256 verify, bricks offline install.
- **Codebase Gap:** `backend/app/data/manifest.json:21,39,57,75,93` & `manifest.payload.json:15,30,45,60,75` use `0000...0001..0005`; `packs.json:19,34,49` & `packs.payload.json:13,25,37` use `1000...0001..0003`; pack sizes `packs.json:18,33,48` are round estimates (`18432000`, `12288000`, `9437184`); zero artifact files exist.
- **FDE Solution & Verification:** Populate real artifact SHA-256 + byte lengths from published CDN objects; add CI test rejecting `^0{16,}`/`^10{16,}` placeholder hashes + `HEAD` content-length check on release.

- **`[FDE-B02 | P0]` Missing Life Pack build/FTS5/hash/sign pipeline & unvalidated CLI signing** — **Resolved (S1)**
- **Field Scenario:** Pack updates rely on hand-edited JSON, risking corrupt FTS5 indexes, mismatched hashes, or bad-schema releases.
- **Codebase Gap:** `backend/scripts/` has only `__init__.py` & `sign_manifest.py` (no `build_packs.py`); root `scripts/` has only `check_secrets.py` & `lint_subproject.mjs`; `backend/scripts/sign_manifest.py:58-83` (`_cmd_sign` line 74) signs arbitrary JSON without Pydantic schema, hash, `expires_at`, or model-ref checks; `backend/app/signing.py:26,137-151` omits `schema_version == "1"` check.
- **FDE Solution & Verification:** Add `backend/scripts/build_packs.py` (deterministic read-only SQLite + FTS5 build, license manifest check, SHA-256/`size_bytes` emission, call `sign_payload`); validate with `ManifestPayload`/`PacksPayload` in `sign_manifest.py` and assert `schema_version == "1"` in `verify_envelope`; pytest reproducible build hash test.

- **`[FDE-B03 | P0]` Single DEV/MVP Ed25519 key & destructive rotation override** — **Resolved (S1)**
- **Field Scenario:** Rotating off `vedok-ed25519-2026-01` drops older offline devices or breaks `manifest`/`packs` during staged cutover.
- **Codebase Gap:** `backend/app/data/public_keys.json:2-5` pins one dev key (`warning` line 3); `backend/app/config.py:57-60` replaces entire keyring when `manifest_public_key_b64` set instead of merging; `backend/app/signing.py:115-134` emits single-sig envelope (no `signatures[]`, no key status/`not_after`/`revoked_key_ids`); `backend/app/services/catalog.py:90-112` never blocks dev key when `env=="production"`; `backend/tests/test_health.py:21-22` hardcodes `vedok-ed25519-2026-01`.
- **FDE Solution & Verification:** Support dual-signed `signatures[]` + keyring metadata (`status`, `not_before`, `not_after`, `revoked_key_ids`), merge env override into keyring, fail startup in `prod` if `key_id` marked dev, add key-rotation doc; pytest dual-key overlap, retiring key accept, revoked key reject.

- **`[FDE-B04 | P0]` Ephemeral `memory://` rate-limit/telemetry & missing Redis driver** — **Resolved (S1)**
- **Field Scenario:** Vercel cold starts or multi-worker restarts wipe crowd telemetry buckets and reset rate limits; enabling `rediss://` crashes app.
- **Codebase Gap:** `backend/app/config.py:31` defaults `rate_limit_storage_uri="memory://"`; `backend/app/main.py:54-58` hardcodes `InMemoryTelemetryStore` (`backend/app/services/telemetry_store.py:62` `ephemeral-memory`); no Redis/Postgres `TelemetryStore` (`telemetry_store.py:44`); `backend/requirements.txt:1-7` lacks `redis` despite `backend/.env.example:13` citing `rediss://`.
- **FDE Solution & Verification:** Add `redis` (+ TLS config + socket timeouts) to `requirements.txt`, wire `storage_options` in `limiter.py:72-78`, implement durable `RedisTelemetryStore`/`PostgresTelemetryStore` behind `TelemetryStore` protocol via env; integration test `rediss://` limiter init + persistence across app re-instantiation.

- **`[FDE-B05 | P0]` Silent ephemeral `RATE_LIMIT_SECRET` fallback in production** — **Resolved (S1)**
- **Field Scenario:** Serverless/container restarts in prod regenerate random HMAC secret, fragmenting daily buckets and bypassing 10/min telemetry caps.
- **Codebase Gap:** `backend/app/limiter.py:58-69`: line 66 raises only when `rate_limit_storage_uri != "memory://"`; `ENV=production` + `memory://` silently returns `secrets.token_bytes(32)` (line 69) with zero warning log.
- **FDE Solution & Verification:** Require `RATE_LIMIT_SECRET` (>=32 chars) whenever `env=="production"` regardless of storage URI, or log explicit fatal error; unit test `Settings(env="production", rate_limit_secret="")` raises `ValueError`.

- **`[FDE-B06 | P1]` Missing model/pack deprecation, revocation & kill-switch fields** — **Resolved (S2)**
- **Field Scenario:** Compromised/OOM-prone model or bad medical pack cannot be remotely deprecated or revoked without shipping app update.
- **Codebase Gap:** `backend/app/schemas/manifest.py:15-44` & `backend/app/schemas/packs.py:12-37` lack `status` (`active`/`deprecated`/`revoked`), `deprecated_at`, `replaced_by`, `deprecation_reason`, `revoked_model_ids`/`revoked_pack_ids`; `backend/app/services/catalog.py:115-156` never excludes revoked/deprecated entries from `recommended_model_id` (line 144).
- **FDE Solution & Verification:** Add lifecycle fields to signed schemas, filter revoked models from `compatible`/`recommended` projections while keeping metadata for installed-model warnings; test revoked model never recommended and flags propagate intact.

- **`[FDE-B07 | P1]` `min_app_version` unvalidated & unenforced** — **Resolved (S2)**
- **Field Scenario:** Older mobile client pulls quant/pack format needing newer `llama.rn` runtime and crashes on load.
- **Codebase Gap:** `backend/app/schemas/manifest.py:32` accepts arbitrary non-semver string (no regex); `backend/app/data/manifest.json:28,46,64,82,100` sets `"1.0.0"`; `backend/app/routers/models.py:19-36` & `backend/app/services/catalog.py:115-156` accept no `app_version` param and do no gating; `PackEntry` (`packs.py:12-27`) omits `min_app_version`.
- **FDE Solution & Verification:** Add strict semver regex on `ModelEntry.min_app_version` & `PackEntry.min_app_version`, accept optional `app_version` query param on `/v1/models/manifest` & `/v1/packs` to project incompatible IDs in unsigned `filter`; pytest semver boundary comparisons (`1.9.0 < 1.10.0`).

- **`[FDE-B08 | P1]` Catalog expiry timestamps discarded & missing integrity checks** — **Resolved (S2)**
- **Field Scenario:** Expired or inverted catalog (`expires_at <= issued_at`), duplicate IDs, or dangling `recommended_model_id` serve HTTP `200` silently.
- **Codebase Gap:** `backend/app/services/catalog.py:73-74,85-86` calls `_parse_iso_utc(...)` and drops results; `load_catalog_state` (`catalog.py:90-112`) omits `expires_at > issued_at`, `now < expires_at`, duplicate `id`, `pack.recommended_model_id in manifest_model_ids`, and `manifest_version` anti-rollback checks.
- **FDE Solution & Verification:** Enforce `expires_at > issued_at`, unique IDs, valid `recommended_model_id` at load (fail-closed -> `503`); surface `is_expired`/TTL warning in `/health` and headers; pytest expired, inverted, duplicate-ID, dangling-ref catalogs.

- **`[FDE-B09 | P1]` `/health` returns HTTP `200` when degraded & lacks readiness signals** — **Resolved (S2)**
- **Field Scenario:** Corrupt/missing catalog or downed Redis still passes Docker `HEALTHCHECK` and LB probes, routing traffic to broken node.
- **Codebase Gap:** `backend/app/routers/health.py:30-45` always returns `200` even when `healthy` (line 36) is `False`; `backend/Dockerfile:30-31` `urllib.request.urlopen` fails only on non-2xx; omits `/health/live` vs `/health/ready`, catalog `expires_at`/age, Redis ping, telemetry bucket fill ratio.
- **FDE Solution & Verification:** Return `503` on `/health` (or `/health/ready`) when catalogs missing/expired or Redis unreachable; add `manifest_expires_at`, `packs_expires_at`, `rate_limit_backend_ok`, `telemetry_bucket_utilization`; update `test_health.py` to assert `503` when degraded.

- **`[FDE-B10 | P1]` Missing OOM, crash, failure-rate & `p95` telemetry signals** — **Resolved (S2)**
- **Field Scenario:** Model OOMing 40% of 4 GB Android phones looks healthy since only successful runs send `tokens_per_sec > 0` (survivorship bias).
- **Codebase Gap:** `backend/app/schemas/telemetry.py:14-31` lacks `outcome` (`ok`/`oom`/`load_failed`/`corrupt_file`/`thermal_throttle`/`truncated`), `app_version`, `error_code`, `download_failed`/`checksum_mismatch`; `TelemetryBucketSummary` (`telemetry.py:39-51`) & `telemetry_store.py:122-139` omit `p25/p75/p95_ttft_ms`, `p95_peak_ram_mb`, `oom_rate`, `failure_rate`.
- **FDE Solution & Verification:** Add allowlisted enum `outcome` + optional `error_code`/`app_version` to `BenchmarkSubmission` (`tokens_per_sec`/`ttft_ms` optional for non-`ok`), compute k-anonymous failure/OOM rates and `p95_peak_ram_mb`/`p75_ttft_ms`; pytest zero-PII `extra="forbid"` + mixed ok/oom bucket math.

- **`[FDE-B11 | P1]` Silent telemetry drop at `max_buckets=256` & bucket-poisoning** — **Resolved (S2)**
- **Field Scenario:** Malicious client sends valid `model_id` with bogus `quant` strings, fills 256 buckets, silently drops real submissions while API returns `202`.
- **Codebase Gap:** `backend/app/routers/telemetry.py:38-45` checks only `model_id` (line 38), skips `quant`/`context_length` validation vs manifest, ignores `bool` return from `store.record(submission)` (line 42); `telemetry_store.py:92-93` returns `False` once `len(_buckets) >= 256` (`config.py:44`).
- **FDE Solution & Verification:** Validate `(model_id, quant)` pair vs loaded manifest (`422` on mismatch), bound `context_length` <= model max, emit drop counter + `507`/`503` (or structured metric) on cap hit, consider LRU eviction; pytest bucket saturation + unknown quant rejection.

- **`[FDE-B12 | P1]` Production request logs silently dropped; no request ID or metrics** — **Resolved (S2)**
- **Field Scenario:** Spike in `429`/`503`/`500` or tampered-catalog failures in prod leaves operators blind with zero logs/counters.
- **Codebase Gap:** `backend/app/middleware.py:63` emits `logger.info` while `backend/Dockerfile:33` passes `--no-access-log` and `backend/app/main.py` sets no logger level/formatter (Python defaults `WARNING`, dropping `INFO`); `middleware.py:63,114` omits `X-Request-ID` and metrics counters.
- **FDE Solution & Verification:** Configure JSON `dictConfig` logger at `INFO` in `create_app()`, generate/propagate `X-Request-ID` header, add structured counters for status class, `sig_verify_fail`, `telemetry_dropped`, `429`; pytest captures JSON `INFO` line + `X-Request-ID` echo.

- **`[FDE-B13 | P1]` Prod config defaults & Vercel edge header gaps** — **Resolved (S2)**
- **Field Scenario:** Prod deploy missing env vars serves localhost CORS or collapses all users behind one proxy IP into shared rate-limit bucket; edge errors lack CSP/HSTS.
- **Codebase Gap:** `backend/app/config.py:28,32` defaults `allowed_origins="http://localhost:3000"` and `trust_proxy_headers=False` with no prod guard; `backend/app/limiter.py:26,34` parses first IP (`x-vercel-forwarded-for`) vs last IP (`x-forwarded-for`); `backend/vercel.json:9-21` omits `Content-Security-Policy` & `Strict-Transport-Security`.
- **FDE Solution & Verification:** Reject `localhost`/`http://` origins in `env=="production"` inside `parsed_allowed_origins()`, standardize proxy-hop trust docs/tests, add CSP + HSTS headers to `vercel.json:13`; pytest prod startup rejection of `http://localhost:3000`.

- **`[FDE-B14 | P1]` Missing version/update-check endpoint** — **Resolved (S2)**
- **Field Scenario:** Mobile app lacks lightweight endpoint to check forced/optional update or catalog versions before fetching multi-MB manifests.
- **Codebase Gap:** `backend/app/main.py:84-87` registers only `/health`, `/v1/models/manifest`, `/v1/packs`, `/v1/telemetry/*`; `backend/app/config.py:26` exposes static `app_version="1.0.0"`; `ManifestPayload` (`manifest.py:35-44`) lacks `min_supported_app_version`, `latest_app_version`, `force_update_url`.
- **FDE Solution & Verification:** Add signed/versioned `GET /v1/app/version` (or `/v1/meta`) returning `min_supported_app_version`, `latest_app_version`, `manifest_version`, `packs_version`, `key_ids`; contract test matching mobile update check.

- **`[FDE-B15 | P2]` Mobile Model Card fields absent from `ModelEntry`** — **Resolved (S3)**
- **Field Scenario:** Mobile model cards cannot render languages, capabilities, description, chat template, stop tokens, or upstream source without client hardcoding.
- **Codebase Gap:** `backend/app/schemas/manifest.py:15-33` lacks `description`, `languages`, `tags`/`capabilities`, `prompt_format`/`chat_template`, `stop_tokens`, `license_url`, `source_repo`, `min_os_version`, `disk_footprint_mb` (`backend/app/signing.py:41` forbids floats in signed payload).
- **FDE Solution & Verification:** Extend `ModelEntry` with integer/string metadata fields (keep `extra="forbid"`), re-sign catalog, update `web/src/lib/types.ts` + `test_contracts.py` parity assertions.

- **`[FDE-B16 | P2]` Telemetry summary filter & outlier-clipping gaps** — **Resolved (S3)**
- **Field Scenario:** Mobile/Web cannot filter crowd tok/s & TTFT by `quant`, `ram_bucket`, `os_major`, or `context_length`; extreme `500 tok/s` reports skew k=5 medians.
- **Codebase Gap:** `backend/app/routers/telemetry.py:48-59` supports only `platform` & `model_id` (no `quant`, `ram_bucket`, `os_major`, `context_length`, `min_samples`, `sort`, `limit`); `backend/app/schemas/telemetry.py:27-28` allows `tokens_per_sec<=500`, `ttft_ms>0` with no per-model sanity clipping in `telemetry_store.py:122-139`.
- **FDE Solution & Verification:** Add query filters + deterministic `sort`/`limit`, compute trimmed/MAD-filtered stats alongside raw median (`min_samples >= 5` floor enforced); pytest filter combos + outlier resistance.

- **`[FDE-B17 | P2]` Missing Life Pack previews, sample entries & detail route** — **Resolved (S3)**
- **Field Scenario:** Slow-4G user cannot preview pack topics, entry count, freshness, or sample Q&A before 9–18 MB download.
- **Codebase Gap:** `backend/app/schemas/packs.py:12-27` omits `version`, `updated_at`, `entry_count`, `languages`, `topics`, `source_url`, `preview_entries`/`sample_entries`; `backend/app/routers/packs.py:20-38` exposes only list `GET /v1/packs` (no `GET /v1/packs/{pack_id}` or `/preview`).
- **FDE Solution & Verification:** Emit bounded `preview_entries` (2–3 items), `entry_count`, `topics`, `updated_at` from `build_packs.py` into `PackEntry` or `GET /v1/packs/{pack_id}/preview`; pytest + `test_contracts.py` coverage.

- **`[FDE-B18 | P2]` Duplicate startup catalog load & missing conditional `ETag`/`304`** — **Resolved (S3)**
- **Field Scenario:** Serverless cold starts verify Ed25519 catalogs twice; mobile re-downloads full signed JSON every 5 min over flaky 4G.
- **Codebase Gap:** `backend/app/main.py:38` and `53` both call `load_catalog_state(cfg)`; `backend/app/routers/models.py:29` and `packs.py:30` set `Cache-Control: public, max-age=300` without `ETag`/`If-None-Match` (`304`) or `stale-while-revalidate`.
- **FDE Solution & Verification:** Load catalog once in `lifespan` (guard if loaded), emit SHA-256 `ETag` of envelope signature + `stale-while-revalidate=600` handling `If-None-Match -> 304`; pytest `304` roundtrip + single load count spy.

### Mobile (`mobile/`)

- **`[FDE-M01 | P0]` Kid Mode PIN bypass & unauthenticated destructive actions (#26)** — **Resolved (S1)**
- **Field Scenario:** Child in Kid Mode taps `Settings` from Chat header, wipes Parent PIN & chat history, or exits Kid Mode after corrupt SecureStore JSON disables lock.
- **Codebase Gap:** `mobile/src/screens/SettingsScreen.js:115-120,129` (`Clear Kid PIN` calls `clearKidPin()`, `Clear Chat History` calls `clearAllThreads()` w/ no PIN check); `mobile/src/screens/ChatScreen.js:270-294` (`Models`/`Profiles`/`Settings` exposed in Kid Mode); `mobile/src/context/AppContext.js:125-128` (`switchProfile` unguarded); `mobile/src/utils/securePin.js:63-71` (corrupt JSON returns `null`, `ProfilesScreen.js:31-32` treats false `hasKidPin()` as unlocked); `securePin.js:7,98,114,119` (sync 100k JS PBKDF2, unguarded `clearKidPin()`, clock-tamperable `Date.now()` lockout).
- **FDE Solution & Verification:** Gate `Settings`/`Models`/destructive ops/`switchProfile` from Kid Mode behind `verifyKidPin()` (fail-closed on corrupt record; PIN confirm + recovery policy + optional biometric); Jest tests for corrupt-record fail-closed + `switchProfile` guard + Maestro Kid Mode exit flow.

- **`[FDE-M02 | P0]` Orphaned multi-GB `.gguf`/`.sqlite` disk files & zombie RAM context (#15)** — **Resolved (S1)**
- **Field Scenario:** User taps `Remove` on 1.5 GB model to free space; SQLite row vanishes while file stays on disk and model stays loaded in RAM.
- **Codebase Gap:** `mobile/src/screens/ModelsScreen.js:97-105,156-158,197-199` (one-tap delete, zero confirm dialog, no disk unlink); `mobile/src/storage/sqlite.js:169-172,208-211` (`deleteInstalledModel`/`deleteLifePack` skip file unlink, active-model re-election, `threads.active_pack_id` cleanup); no `deleteModel` in `AppContext.js` calling `inferenceService.unload()`.
- **FDE Solution & Verification:** Unify `deleteArtifact()` in `AppContext` (confirm sheet, `unload()` if active, `File.delete()` + orphan `.tmp` sweep, SQLite delete, re-elect fallback model) + Storage/Integrity Manager (#15: GB breakdown, re-run SHA-256, clear orphans); Jest test verifying unlink+unload+re-election on active delete.

- **`[FDE-M03 | P0]` Non-resumable 1.5 GB downloads & missing Wi-Fi/disk/concurrency gates (#13, #14)** — **Resolved (S2)**
- **Field Scenario:** Rural 4G drops at 82% of 1.5 GB `.gguf` download and deletes all 1.2 GB instead of pausing/resuming; cellular users burn data unintentionally.
- **Codebase Gap:** `mobile/src/services/ModelDownloader.js:67` (returns `cancel: () => resumable.pauseAsync()` *after* `await resumable.downloadAsync()` finishes; line `157` discards return); `ModelDownloader.js:154,180` (deletes `.tmp` before start and on any error, wiping resume state); `ModelDownloader.js:112,134` checks HTTPS/RAM/disk only — zero Wi-Fi/cellular gate, concurrent-download lock, speed/ETA, or persisted `resumeData`.
- **FDE Solution & Verification:** Store active `resumable` handle + `saveDataAsync()` in SQLite queue (#13) so Pause/Resume/Cancel survive restarts; keep `.tmp` on transient errors (unlink only on SHA-256 mismatch at `163` or Cancel); add `expo-network` Wi-Fi/disk gate `formSheet` (#14) + per-ID mutex; Jest test for transient drop preserving `.tmp` + resume + double-tap lock.

- **`[FDE-M04 | P0]` Single dev signing key, expiry/HTTP/backup gaps & unsafe 4 GB RAM fallback (#32)** — **Resolved (S1+S3)**
- **Field Scenario:** Key rotation bricks offline updates, bad env URL hits plaintext HTTP, missing native module silently disables iCloud exclusion, or 2 GB Android misread as 4 GB OOMs.
- **Codebase Gap:** `mobile/src/config/pinnedKeys.js:4-7` (single dev key `vedok-ed25519-2026-01`, no rotation key); `mobile/src/utils/cryptoVerify.js:117-122` (skips expiry when `expires_at` missing; no `min_app_version`/anti-rollback); `mobile/src/config/api.js:5-10` (no HTTPS check on `EXPO_PUBLIC_API_BASE_URL`); `mobile/modules/vedok-file-utils/index.js:26-33` (`setExcludedFromBackup` silently returns `false` when native module absent, ignored by `AppContext.js:89-93` `Promise.allSettled`); `mobile/src/utils/deviceGuard.js:8,116-122` (`DEFAULT_DEVICE_RAM_MB = 4096` fallback).
- **FDE Solution & Verification:** Pin primary+next Ed25519 keys, require `expires_at`+`min_app_version`+monotonic version, enforce HTTPS in `api.js` (allow loopback only in `__DEV__`), surface backup-exclusion failure in Privacy Trust Center (#32), change unknown RAM fallback to conservative 2048 MB w/ warn; Jest tests for HTTP reject, missing-expiry reject, dual-key verify, 2 GB fallback.

- **`[FDE-M05 | P0]` Expired/unreachable catalog wipes offline Models list & onboarding wall (#19, #29, #30)** — **Resolved (S2)**
- **Field Scenario:** Device offline past catalog `expires_at` opens empty Models/Onboarding screens with no cached-age notice or fetch timeout.
- **Codebase Gap:** `mobile/src/services/CatalogService.js:5-18` (no `AbortController` timeout, no `fetched_at` stored); `CatalogService.js:38-47` (`getCachedManifest`/`getCachedPacks` return `null` when expired, conflating stale-offline cache with tampered signature); `mobile/src/screens/OnboardingScreen.js:126` (manual fetch button, no offline detection, no profile step or value carousel).
- **FDE Solution & Verification:** Add 10s `AbortController` timeout, persist `fetched_at`, return `{ envelope, status: 'fresh'|'stale_offline'|'invalid_sig' }` so verified stale cache renders read-only w/ "Offline · verified X days ago" badge (#19); auto-fetch on Onboarding w/ Welcome Carousel (#29) + Profile picker (#30); Jest test distinguishing `stale_offline` vs `invalid_sig`.

- **`[FDE-M06 | P0]` No Error Boundary, OOM/corrupt-file recovery & `unload()` leak (#38)** — **Resolved (S2)**
- **Field Scenario:** Native OOM, corrupt `.gguf`, or render crash shows dead screen/generic `modelError` string with zero recovery path.
- **Codebase Gap:** `mobile/app/_layout.js:45-55` (no React Error Boundary); `mobile/src/context/AppContext.js:62-79,99-104` (fire-and-forget boot load, generic error, no auto-fallback/retry); `mobile/src/services/InferenceService.js:105-128,253-259` (no OOM/corrupt error classification, `unload()` lacks `try/catch` around `context.release()`).
- **FDE Solution & Verification:** Wrap `RootLayout` in ErrorBoundary + Recovery screen (#38: `Switch to Smaller Model`, `Lower Context 2048`, `Verify SHA-256`, `Copy Sanitized Report`); catch `release()` in `unload()` and clear `this.context`/`activeModel` in `finally`; Jest test for `release()` throw cleanup + OOM error classifier.

- **`[FDE-M07 | P0]` Persistent First Aid banner bloat & unconfigured splash/icons (#27, #28)** — **Resolved (S1)**
- **Field Scenario:** After acknowledging First Aid notice, warning box eats ~25–30% chat height forever; cold start shows default Expo blank screen + bare spinner.
- **Codebase Gap:** `mobile/src/components/DisclaimerBanner.js:7-22` (stays full-height after `acknowledged === true`, rendered at `ChatScreen.js:300`); `mobile/app.config.js:3-46` (zero `icon`, `splash`, `adaptiveIcon`, or `expo-splash-screen` plugin despite `mobile/package.json:28`); `mobile/app/index.js:21` (bare `ActivityIndicator`).
- **FDE Solution & Verification:** Collapse acknowledged banner into 1-line compact safety pill opening Emergency Quick Card modal (#27: full disclaimer, dialer confirm, jump to First Aid reader); add app icons/adaptive icon/splash plugin + branded warmup progress (#28: model name + "Offline & Private"); verify `expo config --type public` includes splash/icons + Jest snapshot test for collapsed pill.

- **`[FDE-M08 | P0]` Duplicate headers, missing `expo-router/drawer` thread shell & Global Search (#1, #2)** — **Resolved (S2)**
- **Field Scenario:** Users cannot browse, pin, rename, delete, or search past conversations despite existing SQLite tables; double headers crowd small screens.
- **Codebase Gap:** `mobile/app/_layout.js:25-30` (Stack header) duplicated by `mobile/src/screens/ChatScreen.js:249-295` (`navBar` text chips); `mobile/src/storage/sqlite.js:235` (`listThreads`/`deleteThread` unused; no `pinned`/rename/FTS5 chat index); `mobile/package.json:11-53` (missing `react-native-gesture-handler` required for `expo-router/drawer`).
- **FDE Solution & Verification:** Install `react-native-gesture-handler` (not `@react-navigation/drawer`), adopt `expo-router/drawer` single-header shell w/ grouped Thread History Drawer (#1: Pinned/Today/Yesterday/7d/Older, swipe rename/pin/delete) + Global FTS5 Search screen (#2 across threads/messages/packs); Jest test for thread CRUD+FTS5 + Maestro drawer smoke flow.

- **`[FDE-M09 | P0]` Streaming scroll bug, cramped bubbles & missing Model Switcher / Message Actions (#4, #5)** — **Resolved (S2)**
- **Field Scenario:** Screen never scrolls to streamed reply; Elder `1.35x` prose cramps in 88% card; model switch forces leaving chat; zero Copy/Edit/Regen/Share/TTS.
- **Codebase Gap:** `mobile/src/screens/ChatScreen.js:60,363` (`listRef` never scrolled; `active_pack_id` never restored at `76-82`); `mobile/src/components/ChatBubble.js:23,61-62` (TTFT shows `'…'`, `maxWidth: '88%'` bordered box); `ChatScreen.js:249-295` (no model pill switcher); `ChatBubble.js` (zero message actions); `mobile/src/screens/ChatScreen.styles.js:61` (`packChip` lacks `minHeight: theme.minTouchTarget`).
- **FDE Solution & Verification:** Auto-scroll `listRef` on send/stream (respect user scroll-up), pulse thinking state, restore thread `active_pack_id`, switch assistant replies to full-width prose (`<=68ch` tablet), add header pill -> Model Switcher `formSheet`/`AppSheet` (#4) and long-press/footer Message Action `AppSheet` (#5: Copy/Edit/Regen/Continue/Share/TTS/Delete), enforce `44/56dp` on `packChip`; Jest + Maestro scroll/copy checks.

- **`[FDE-M10 | P0]` Discarded RAG citations & missing non-LLM Pack Reader / Detail cards (#12, #20, #21, #22)** — **Resolved (S2)**
- **Field Scenario:** Emergency user needs CPR steps at 3% battery without waiting for LLM; chat hides Life Pack source; catalog cards omit license, summary, crowd speed.
- **Codebase Gap:** `mobile/src/services/PackSearchService.js:55,61-71` (returns `{id,title,snippet,source,packId,packTitle}` dropped at `ChatScreen.js:168-174`; `LIKE` fallback unescaped `%`/`_`; unguarded `closeAsync()` in `finally`; no `browseEntries`/`getEntryById`); `mobile/src/screens/ModelsScreen.js:126,156,197` (flat cards skip `summary`, `license`, `recommended_model_id`, and backend `GET /v1/telemetry/summary` tok/s/TTFT).
- **FDE Solution & Verification:** Persist `citations_json` per message, render tappable `[1]` chips opening Citation `AppSheet` (#22); add Model Detail Card (#12 w/ crowd median tok/s/TTFT), Pack Detail (#20), zero-LLM Offline Pack Browser & Reader (#21); escape `LIKE` wildcards + catch `closeAsync()`; Jest tests for `browseEntries`, escaped fallback, citation persistence.

- **`[FDE-M11 | P0]` Hidden thermal/RAM health, Elder simplified home & legal/FAQ hubs (#17, #24, #36)** — **Resolved (S3)**
- **Field Scenario:** Elder user lands in dense chat UI; users hitting slowdowns/heat cannot test phone speed outside hidden 5-tap Diagnostics or read offline FAQ/OSS licenses.
- **Codebase Gap:** `mobile/src/screens/DiagnosticsScreen.js:12` (hidden dev table only; no thermal/battery/30s benchmark runner); `mobile/src/config/profiles.js:9-78` (no Elder giant-tile home); `mobile/src/screens/SettingsScreen.js` (no About/OSS Licenses/Offline FAQ screen).
- **FDE Solution & Verification:** Add Device Health & 30s Benchmark screen (#17), optional Elder Quick-Tile Home (#24: `56dp+` Scam Check/Voice/First Aid/Explain/Recent), About/Licenses/Offline FAQ (#36); Jest test checking `PROFILE_IDS.ELDER` routes to Elder Home + Maestro `02_family_profiles.yaml` extension.

- **`[FDE-M12 | P1]` Silent `maxTokens: 512` truncation, hardcoded sampling & polluted telemetry (#16)** — **Resolved (S2)**
- **Field Scenario:** Long study checklist cuts off mid-sentence with no `Continue`; Gemma/Phi leak stop tokens; canceled runs upload bogus tok/s telemetry when opted in.
- **Codebase Gap:** `mobile/src/services/InferenceService.js:155,185-186,200,206` (`maxTokens=512` silent cutoff, hardcoded `temperature: 0.4`, stop list misses `<end_of_turn>`/`<|end|>`, no `truncated` flag, static `estimated_ram_mb` reported as `peakRamMb`); `ChatScreen.js:199` (fires `sendBenchmark` even if stopped); `mobile/src/services/TelemetryService.js:86-95` (no timeout, no error/OOM counts, no local sent-log buffer).
- **FDE Solution & Verification:** Expose `truncated` flag -> `Continue` button, per-family stop tokens, preset/advanced Gen Params `formSheet`/`AppSheet` (#16), omit `peak_ram_mb` when unavailable, skip telemetry on canceled turns, add 8s timeout + ring-buffer sent log for Trust Inspector (#32); Jest tests for truncation flag, stop-token merge, cancel telemetry skip.

- **`[FDE-M13 | P1]` SQLite schema missing migrations, `busy_timeout`, atomic writes & P1 state (#3, #6, #7, #11, #23, #25, #31, #33, #34, #35, #37)** — **Resolved (S2+S3)**
- **Field Scenario:** Future app update breaks local DB with no migration runner; concurrent writes hit SQLITE_BUSY; users lack Incognito, Artifacts, Personas, Scam Share Intake, Backup, Memory, A11y slider, App Lock.
- **Codebase Gap:** `mobile/src/storage/sqlite.js:6,61-67,252-260` (no `PRAGMA user_version` migrations, no `busy_timeout`, non-transactional `addMessage`, no `pinned`/`archived`/`model_id`/`citations_json`/`truncated` cols); `mobile/src/storage/mmkv.js:12` (full catalog JSON in MMKV); `mobile/src/theme/ThemeProvider.js:62` (stale `useState(initialPreference)`; font scale locked to Elder); `AppContext.js` (no `AppState` blur/App Lock hook).
- **FDE Solution & Verification:** Add `user_version` migration runner + `busy_timeout=5000` + `withTransactionAsync` in `addMessage`; move cached envelopes to file JSON; decouple font scale (`0.9x–1.6x`) + sync prop in `ThemeProvider`; ship #3 Incognito, #6 Artifact/Code Reader, #7 Prompt Templates, #11 Scam Share Intake, #23 Active Pack Picker `AppSheet`, #25 Personas, #31 Starter Pack Step, #33 Encrypted Backup/Export, #34 Memory, #35 A11y Prefs, #37 Biometric App Lock; Jest migration + transaction tests.

- **`[FDE-M14 | P1]` Zero icons/motion/haptics, plain code blocks & Reanimated v4 sheet constraint** — **Resolved (S1)**
- **Field Scenario:** Raw text chips (`New`, `Models`, `Send`), flat composer, unstyled code blocks lag flagship polish; incompatible sheet libs crash under Reanimated 4.5.1.
- **Codebase Gap:** `mobile/package.json:11-58` (0 icon/haptic/clipboard/network/TTS/biometric/picker/share deps; `overrides` pins `react-native-reanimated: 4.5.1` + `react-native-worklets: 0.10.1`); `mobile/src/components/SafeMarkdown.js:59` (no code Language/Copy header); `ChatScreen.js:394` (composer lacks `+` tools/mic/context ring); `mobile/src/theme/colors.js:1-95` (missing `sheetSurface`, `citationBg`, `statusOffline`, `codeHeaderBg`, `shimmer`).
- **FDE Solution & Verification:** Add `lucide-react-native`, `expo-haptics`, `expo-clipboard`, `expo-network`, `expo-speech`, `expo-local-authentication`, `expo-document-picker`, `expo-sharing`; standardize ALL sheets on Expo Router `presentation: 'formSheet'` or custom `AppSheet` modal (zero incompatible Reanimated sheet libs); add code Copy bar + semantic tokens honoring `isReduceMotionEnabled`; run `npm run lint && npm test` + WCAG AAA check.

- **`[FDE-M15 | P2]` Missing multimodal, voice, response branching & BYOM `.gguf` (#8, #9, #10, #18)** — **Resolved (S3)**
- **Field Scenario:** Users cannot dictate offline, attach PDF/scam screenshots, compare 1B vs 3B drafts, or import local `.gguf` weights.
- **Codebase Gap:** `mobile/app.config.js:11-22` (no camera/mic permissions or `UIFileSharingEnabled`); `mobile/src/services/InferenceService.js:121` (text-only `llama.rn`, no `mmproj` VLM); `mobile/src/services/ModelDownloader.js:112` (HTTPS catalog only, no unverified local `.gguf` import); `mobile/src/storage/sqlite.js:19-26` (no `parent_msg_id`/branch index).
- **FDE Solution & Verification:** Add #8 Attachment/OCR `AppSheet`, #9 Offline STT/TTS Voice Modal, #10 Branch `< 1 / 2 >` switcher (`parent_msg_id`), #18 BYOM `.gguf` importer (explicit "Unverified third-party file" gate + RAM guard + optional SHA-256 check); Jest tests for branch tree + BYOM RAM block.

### Web (`web/`)

- **`[FDE-W01 | P0]` Unsigned fallback falsely labeled "Offline verified snapshot" + weak manifest validation** — **Resolved (S1)**
- **Field Scenario:** `/benchmarks` during API outage or load shows `"Offline verified snapshot"` for unsigned placeholder hashes, breaking Ed25519 trust guarantees.
- **Codebase Gap:** `web/src/components/BenchmarksView.tsx:106-116` shows `"Offline verified snapshot"` for both `loading` and `fallback`; `web/src/lib/fallbackData.ts:18,33,48,63,78,92` sets `signature: ''` with placeholder `sha256`; `web/src/lib/api.ts:25-29` skips `signature`, `key_id`, `canonicalization`, `expires_at`, and per-model field checks (no WebCrypto/Ed25519 verify).
- **FDE Solution & Verification:** Split `loading` vs `fallback` badges to `"Unverified static snapshot (API offline)"`, require non-empty `signature`/`key_id`/`expires_at`/valid model fields (+ optional Ed25519 verify vs pinned keys); Vitest assertions for `loading`, `fallback`, empty-signature rejection.

- **`[FDE-W02 | P0]` Production `NEXT_PUBLIC_API_BASE_URL` silently defaults to `http://localhost:8000`** — **Resolved (S1)**
- **Field Scenario:** Prod build missing env var bakes loopback `connect-src 'self' http://localhost:8000` into CSP, breaking all live fetches via mixed-content/loopback errors.
- **Codebase Gap:** `web/next.config.ts:3-16,33` and `web/src/lib/api.ts:5,8-18` fall back to `http://localhost:8000` regardless of `NODE_ENV === 'production'`.
- **FDE Solution & Verification:** Throw build error in `next.config.ts` and `api.ts` when `NODE_ENV === 'production'` and `NEXT_PUBLIC_API_BASE_URL` unset/non-HTTPS (unless explicit opt-out flag for local Playwright); CI prod-env build check.

- **`[FDE-W03 | P1]` Privacy policy omits wire-level `device_ram_mb`, store labels, couples deletion to RAM store** — **Resolved (S2)**
- **Field Scenario:** Play Data Safety / App Store review flags mismatch between disclosed "coarse RAM bucket" vs exact `device_ram_mb` POSTed and stale deletion wording post-Postgres migration.
- **Codebase Gap:** `web/src/app/privacy/page.tsx:41,177` omits exact `device_ram_mb` sent before server bucketing (`mobile/src/services/TelemetryService.js:57`, `backend/app/schemas/telemetry.py:26`); `:219` ties deletion to `"memory roll-over"`; `:195` claims `"no third-party requests"` without qualifying cross-origin API host; missing legal controller, jurisdiction/COPPA/GDPR, retention TTL, TLS-in-transit, Apple Privacy Nutrition category names (`Diagnostics -> Performance Data`).
- **FDE Solution & Verification:** Disclose transient `device_ram_mb` (bucketed on ingest, discarded), add retention/controller/TLS-in-transit/Apple & Play label mappings, decouple deletion copy from `InMemoryTelemetryStore`; extend `web/src/__tests__/privacy.test.tsx`.

- **`[FDE-W04 | P1]` Web security header gaps & `Permissions-Policy` drift vs backend** — **Resolved (S2)**
- **Field Scenario:** Web origin serves no HSTS or `upgrade-insecure-requests`, retains `'unsafe-inline'` in prod `script-src`, drifts from backend headers.
- **Codebase Gap:** `web/next.config.ts:19-21,35-44` omits `Strict-Transport-Security`, `upgrade-insecure-requests`, `Cross-Origin-Opener-Policy`, `X-Permitted-Cross-Domain-Policies`; allows prod `script-src 'self' 'unsafe-inline'`; sets `browsing-topics=()` (`:42`) vs `interest-cohort=()` in `backend/app/middleware.py:21` and `backend/vercel.json:17`.
- **FDE Solution & Verification:** Add HSTS (prod), `upgrade-insecure-requests`, `COOP`, `X-Permitted-Cross-Domain-Policies`, align `Permissions-Policy` across all 3 configs (drop deprecated `interest-cohort=()`), hash inline scripts or add nonce strategy; assert headers in Playwright E2E.

- **`[FDE-W05 | P1]` `RamChecker` platform filter race, un-debounced fetches & RAM/disk guard drift** — **Resolved (S2)**
- **Field Scenario:** Switching Android/iOS briefly shows stale counts/recs; rapid slider drags hit `60/min` `slowapi` limits; web approves 2.4 GB models with zero storage warning.
- **Codebase Gap:** `web/src/components/RamChecker.tsx:73-75` checks `manifest.filter.ram_mb === ramMb` without checking `manifest.filter.platform === (queryPlatform ?? null)`; `:47-71` fires un-debounced fetches per tick (hitting `backend/app/routers/models.py:18` `60/minute`); `web/src/lib/ramGuard.ts:4-80,95` omits `evaluateDiskGuard` (`mobile/src/utils/deviceGuard.js:44-62`), mixes decimal `formatBytes` (`1_000_000_000`) with binary `ramGb * 1024`, picks single max-RAM model vs mobile dual `fast`/`smart` tiers (`deviceGuard.js:88-107`).
- **FDE Solution & Verification:** Check both `ram_mb` and `platform` on cached `manifest.filter`, debounce slider fetch 200ms, show required free disk (`1.25 * size + 256 MiB`) note/unit consistency; Vitest race/debounce tests.

- **`[FDE-W06 | P1]` Misleading offline/loading telemetry empty states & raw internal strings** — **Resolved (S2)**
- **Field Scenario:** When API down/loading, `/benchmarks` shows `"Not enough anonymous samples yet"` and `0` samples, indistinguishable from live zero-sample backend, and leaks `"ephemeral-memory"`.
- **Codebase Gap:** `web/src/components/BenchmarksView.tsx:264` uses low-sample heading even when `telemetrySource === 'fallback'` (drops `result.error`); `:233,240` renders `0` during `loading`/`fallback`; `:189` exposes raw `telemetry.persistence` (`"ephemeral-memory"`).
- **FDE Solution & Verification:** Separate `loading`, `offline/error` (with retry button), and `live <5 samples` UI states; render `—` for KPIs while loading/offline; replace raw `persistence` key with plain-language label; Vitest fallback test.

- **`[FDE-W07 | P1]` Hardcoded placeholder fallback catalog & Life Packs never fetched live** — **Resolved (S2)**
- **Field Scenario:** Updating signed backend models/packs leaves web home Life Packs and offline fallback stale with dummy `0000...`/`1000...` SHA-256 digests.
- **Codebase Gap:** `web/src/lib/fallbackData.ts:18,33,48,63,78,107,120,133` hardcodes fake digests with no sync gate vs `backend/app/data/*.payload.json`; `web/src/app/page.tsx:17,205` renders static `LIFE_PACKS` (`api.ts` has no `/v1/packs` client).
- **FDE Solution & Verification:** Add `fetchPacks()` in `web/src/lib/api.ts`, generate `fallbackData.ts` or assert CI parity vs `backend/app/data/{manifest,packs}.payload.json`, flag placeholder hashes pre-release.

- **`[FDE-W08 | P1]` `TelemetryCharts` false P25–P75 claim, dead fields, mobile clipping & a11y gaps** — **Resolved (S2)**
- **Field Scenario:** Users expect P25–P75 error bars promised by subtitle; mobile clips angled model labels; screen readers cannot navigate chart values.
- **Codebase Gap:** `web/src/components/TelemetryCharts.tsx:49` claims `"Includes P25–P75 range."` while `p25`, `p75`, `samples` (`:18-26,33-39`) never render; `<Tooltip />` (`:62,84,109`) uses unstyled default with no range/sample formatter; `YAxis` lacks units; `XAxis` (`height={60}`, `angle={-18}`) clips long names on narrow viewports; `role="img"` wrappers (`:50,72,97`) lack `aria-describedby` linking table.
- **FDE Solution & Verification:** Add custom `<Tooltip />` showing P25–P75 & `sample_count` (or remove false subtitle + add `ErrorBar`), add `YAxis` unit labels, truncate/wrap X labels on narrow screens, wire `aria-describedby`; Vitest render assertions.

- **`[FDE-W09 | P2]` Missing dark mode tokens, `color-scheme`, and `prefers-reduced-motion` handling** — **Resolved (S3)**
- **Field Scenario:** OS dark mode or reduced-motion users get bright light UI, unthemed native controls, forced smooth scrolling.
- **Codebase Gap:** `web/src/app/globals.css:3-34` defines light-only `@theme` tokens (no `prefers-color-scheme: dark` parity with `mobile/src/theme/colors.js`, no `color-scheme`), unconditional `scroll-behavior: smooth` (`:32`).
- **FDE Solution & Verification:** Wrap `scroll-behavior: smooth` in `@media (prefers-reduced-motion: no-preference)`, declare `color-scheme`, add dark-mode token overrides; check via Playwright `reducedMotion` / `colorScheme`.

- **`[FDE-W10 | P2]` Header/footer a11y, responsive polish, SEO metadata & consumer jargon** — **Resolved (S3)**
- **Field Scenario:** Keyboard/mobile users lack active-route cues and focus rings; shared links lack OG cards/favicon; consumers see internal `"FDE"` labels and dead store badges.
- **Codebase Gap:** `web/src/components/SiteHeader.tsx:9,24-40` lacks `aria-current="page"`, `whitespace-nowrap`, `focus-visible:ring-2` on nav links (logo only); `web/src/components/SiteFooter.tsx:12-23` lacks focus rings; `web/src/app/layout.tsx:6-16` lacks `metadataBase`, `openGraph`, `twitter`, `icons`, `robots.txt`/`sitemap.ts` (`web/public/` missing); `web/src/app/page.tsx:105,112,116` & `web/src/app/benchmarks/page.tsx:36` show `"FDE"` jargon and non-interactive `"Coming Soon"` spans; `BenchmarksView.tsx:130-156` omits `min_app_version`, `expires_at`, truncated `sha256`.
- **FDE Solution & Verification:** Add active nav Client wrapper (`aria-current="page"`, focus rings, `whitespace-nowrap`), favicon/`opengraph-image`/`sitemap.ts`, plain-language copy + release-notes link, expose `min_app_version`/`expires_at`/`sha256` prefix in registry table; Playwright axe/smoke check.

- **`[FDE-W11 | P2]` Minor `RamChecker` & `BenchmarksView` edge states** — **Resolved (S3)**
- **Field Scenario:** 24–32 GB tablet/flagship users cannot test RAM >16 GB; screen readers hear raw slider numbers; transient outages force full page reload.
- **Codebase Gap:** `web/src/components/RamChecker.tsx:139-145` caps range at `max={16}` without `aria-valuetext`; `BenchmarksView.tsx:41-81` lacks retry trigger on fallback and drops manifest fetch errors.
- **FDE Solution & Verification:** Add `aria-valuetext={`${ramGb} gigabytes`}` (consider `max={24}` or `32` preset), add Retry button in `BenchmarksView` offline banner; cover in `RamChecker.test.tsx` / `BenchmarksView.test.tsx`.

### Ops & CI (`.github/`, `scripts/`, root)

- **`[FDE-O01 | P0]` CI missing standalone catalog CLI verification, `expires_at` freshness gate & payload parity checks** — **Resolved (S1)**
- **Field Scenario:** Expired catalogs, drifting `*.payload.json`, or stale `web/src/lib/fallbackData.ts` ship green while `pytest` passes `verify_envelope` on served envelopes (`test_manifest.py:24`, `test_packs.py:24`).
- **Codebase Gap:** `.github/workflows/ci.yml` never runs `python -m scripts.sign_manifest verify` on `backend/app/data/{manifest,packs}.json`, never checks `*.payload.json == *.json["payload"]` or `fallbackData.ts` parity; `backend/app/services/catalog.py:73-74,85-86` only parses `expires_at` syntax without asserting `expires_at > now` (zero expiry tests in `backend/tests/`).
- **FDE Solution & Verification:** Add CI step running `sign_manifest verify`, asserting `*.payload.json` + `fallbackData.ts` parity, failing if `expires_at` <30 days out, flagging placeholder `0000...`/`1000...` hashes on release tags.

- **`[FDE-O02 | P0]` Vercel serverless deploy & prod rate-limit secret defaults risk silent split-brain** — **Resolved (S1)**
- **Field Scenario:** Deploying `backend/` to Vercel or multi-worker containers without `RATE_LIMIT_STORAGE_URI`/`RATE_LIMIT_SECRET` boots with per-instance ephemeral secrets, broken rate limits, lost telemetry, missing edge security headers.
- **Codebase Gap:** `backend/app/config.py:30-31` defaults `rate_limit_secret=""` + `rate_limit_storage_uri="memory://"`; `backend/app/limiter.py:66-67` requires `RATE_LIMIT_SECRET` only when storage != `"memory://"`; `backend/vercel.json:1-22` uses legacy `builds`/`routes`, lacks `Strict-Transport-Security`/`Content-Security-Policy`, sends `interest-cohort=()` (`:17`), no `backend/.vercelignore` to exclude `tests/`, `scripts/`, `.venv/`.
- **FDE Solution & Verification:** Require `RATE_LIMIT_SECRET` (>=32 chars) whenever `ENV=production` (or explicit `ALLOW_EPHEMERAL_STATE=true` for single-replica MVP), add `backend/.vercelignore`, modernize `vercel.json` with HSTS/CSP + aligned `Permissions-Policy`; add `test_config` prod-fail tests.

- **`[FDE-O03 | P1]` `test_contracts.py` misses endpoints, schemas, pinned-key/fallback parity & uses fragile regex** — **Resolved (S2)**
- **Field Scenario:** Renaming `/v1/packs` envelope fields, `API_ENDPOINTS`, `ramGuard` ratios, or `os_major`/`context_length` telemetry fields silently breaks mobile/web while `check:contracts` passes.
- **Codebase Gap:** `backend/tests/test_contracts.py:16-26,30-45` uses regex parsing (misses types/nullability/enums like `RamBucket`/`Platform`); `:85-95` skips `SignedPacksResponse`/`PacksFilter` (absent from `web/src/lib/types.ts`); `:140-150` POST sample omits `os_major` & `context_length`; never checks `mobile/src/config/api.js` endpoints, `GET /health`, `web/src/lib/fallbackData.ts`, or `ramGuard.ts` vs `deviceGuard.js` vs `catalog.py`; root `package.json:9` hardcodes Unix `backend/.venv/bin/pytest`.
- **FDE Solution & Verification:** Add OpenAPI JSON-schema diff or `openapi-typescript`/Zod contract check, assert `SignedPacksResponse`, `API_ENDPOINTS`, `GET /health`, `os_major`+`context_length`, RAM ratio constants, replace hardcoded `.venv` path in root `package.json` with cross-platform runner.

- **`[FDE-O04 | P1]` Missing EAS/mobile release automation, iOS prebuild gate & native-dep trigger** — **Resolved (S2)**
- **Field Scenario:** Native RN/Expo dependency bumps break iOS builds (`llama.rn` / `VedokFileUtilsModule`) uncaught by CI; store releases stay manual.
- **Codebase Gap:** No `mobile/eas.json`; `.github/workflows/ci.yml:272-298` (`mobile-prebuild-check`) runs Android only (`--platform android`), skips iOS prebuild + `NSURLIsExcludedFromBackupKey` check; `:77` omits `mobile/package.json` and `mobile/package-lock.json` from `mobile_native` trigger; no Docker/catalog release workflow.
- **FDE Solution & Verification:** Add `mobile/eas.json` (dev/preview/production), add `mobile/package*.json` to `mobile_native` filter, add macOS-runner iOS prebuild check (or gated PR label job), add tagged release workflow for signed catalogs + container build.

- **`[FDE-O05 | P1]` `scripts/check_secrets.py` blind spots & unpinned GitHub Actions** — **Resolved (S2)**
- **Field Scenario:** Dev without local `gitleaks` commits `.p8`/`.keystore`/`.gguf`/`.sqlite` or raw Base64 Ed25519 seed, passing pre-commit; compromised `@v4`/`@v2` Action tag executes in CI.
- **Codebase Gap:** `scripts/check_secrets.py:19-40` blocks only `.env*`, `.pem`, `.key`, `ed25519_*` (omitting `.keystore`, `.jks`, `.p8`, `.p12`, `.mobileprovision`, `*.gguf`, `*.sqlite` in `.gitignore:36-46`, plus `EXPO_TOKEN`, `VERCEL_TOKEN`, `REDIS_URL`, `ghp_`, `AKIA`); `:108-112` `--all` reads working tree not git index; no `.gitleaks.toml`; `.github/workflows/ci.yml:29,34,47,94,97,134,143,180,189,227,230,243,265,283,286` uses mutable major tags instead of commit SHAs.
- **FDE Solution & Verification:** Align `check_secrets.py` suffixes/patterns with `.gitignore` + token regexes, add `.gitleaks.toml` rule for 32-byte Ed25519 seed env patterns, add unit test for `check_secrets.py`, pin all Actions to full commit SHAs (Dependabot/Renovate).

- **`[FDE-O06 | P1]` CI dependency audit, formatting, and container build gaps** — **Resolved (S2)**
- **Field Scenario:** Root dev tooling (`husky`/`lint-staged`), Prettier drift, moderate CVEs, broken Docker builds bypass CI until release.
- **Codebase Gap:** `.github/workflows/ci.yml` never runs `npm audit` on root `package.json`, never runs `format:check` for `mobile/` (`mobile/package.json:11`) or `web/` (`web/package.json:12`), uses `--audit-level=high` (`:163,217`) ignoring `moderate`, never builds/scans `backend/Dockerfile`, keeps dead `"Skip notice"` branches (`:136,182`); `backend/requirements.txt` lacks `--require-hashes` lock.
- **FDE Solution & Verification:** Add root `npm audit`, `npm run format:check` in `mobile` & `web` jobs, drop dead skip steps, add `docker build` + Trivy/health smoke job, consider `pip-compile --generate-hashes` for `requirements.txt`.

- **`[FDE-O07 | P1]` `backend/Dockerfile` `HEALTHCHECK` passes when degraded + unpinned base/pip** — **Resolved (S2)**
- **Field Scenario:** Container boots with missing/corrupt `manifest.json`/`packs.json`, returns `{"status":"degraded"}` HTTP `200`, orchestrator routes prod traffic to it.
- **Codebase Gap:** `backend/Dockerfile:30-31` `HEALTHCHECK` checks HTTP 200 only via `urllib.request.urlopen`, while `backend/app/routers/health.py:38` returns HTTP `200` with `status="degraded"`; `:1,12` uses unpinned `python:3.12-slim` (no digest); `:9` runs unpinned `pip install --upgrade pip`; `:33` omits `--timeout-graceful-shutdown` and PID 1 signal wrapper.
- **FDE Solution & Verification:** Parse JSON in `HEALTHCHECK` asserting `data["status"] == "ok"` (exit non-zero otherwise), pin base image digest + `pip` version, add `--timeout-graceful-shutdown 10`, test container build+health in CI.

- **`[FDE-O08 | P1]` `lint-staged.config.mjs` & `scripts/lint_subproject.mjs` cross-platform/coverage gaps** — **Resolved (S2)**
- **Field Scenario:** Windows contributors fail pre-commit hooks; staged `backend/app/data/*.json`, `mobile/modules/**/*.ts`, or type-breaking `web/` edits slip past lint-staged.
- **Codebase Gap:** `scripts/lint_subproject.mjs:10-15` calls `node_modules/.bin/<bin>` without Windows `.cmd` handling or existence guard; `lint-staged.config.mjs:12-26` omits `backend/app/data/*.json`, `mobile/**/*.{ts,tsx,mjs,cjs}`, and `web/` `tsc --noEmit`.
- **FDE Solution & Verification:** Check `process.platform === 'win32'` (append `.cmd`) and verify `binPath` exists before `spawnSync`, add JSON schema/signature check rule for `backend/app/data/*.json`, extend `mobile/` glob to `.{js,jsx,ts,tsx,mjs}`, run `node` smoke test in CI.

- **`[FDE-O09 | P2]` `SECURITY.md`, `DECISIONS.md` & `ROADMAP.md` drift** — **Resolved (S3)**
- **Field Scenario:** Auditors and new engineers follow outdated version pins, wrong paths, stale header/test claims.
- **Codebase Gap:** `docs/DECISIONS.md:9` pins `"React 19.2.3"` vs `mobile/package.json:33` (`"react": "19.2.9"`); `docs/ROADMAP.md:9-10` cites `scripts/sign_manifest.py` (actual `backend/scripts/sign_manifest.py`) and `"6 pytest modules"` (actual `7`, including `test_contracts.py`); `SECURITY.md:10-23` omits `web/next.config.ts` missing HSTS / `Permissions-Policy` drift and disclosure SLA/PGP key.
- **FDE Solution & Verification:** Sync ADR-001 React version, `ROADMAP.md` path/test counts & Phase 4 E2E note, add disclosure SLA to `SECURITY.md`, tie key rotation checklist to CI expiry check.

- **`[FDE-O10 | P2]` CI `changes` filter misses root/workflow edits & `web-e2e` rebuilds redundantly** — **Resolved (S3)**
- **Field Scenario:** Pushes modifying `.github/workflows/ci.yml` or root config skip `web-e2e`; docs-only PRs still run full Playwright+Chromium builds.
- **Codebase Gap:** `.github/workflows/ci.yml:74` matches only `^(backend|web)/` (missing `.github/workflows/ci.yml`, `package.json`, `lint-staged.config.mjs`); `:222` unconditionally runs `web-e2e` on every `pull_request`; `web/playwright.config.ts:44` runs full `npm run build` from scratch.
- **FDE Solution & Verification:** Include `^\.github/workflows/ci\.yml$|^package\.json$|^lint-staged\.config\.mjs$` in `web_or_backend` filter, gate PR `web-e2e` on `needs.changes.outputs.web_or_backend == 'true'`, reuse `.next` build or run against `127.0.0.1` consistently.

---

## 4. 38-Screen Mobile Parity Map

Every screen `#1–#38` accounted for (zero gaps, zero duplicates; shell primitives follow Section 2):

| # | Screen / Sheet | Sprint | Primitive | FDE ID |
| :---: | :--- | :---: | :--- | :--- |
| 1 | Thread History Drawer / Sidebar | S2 | `expo-router/drawer` | `FDE-M08` |
| 2 | Global Offline Search | S2 | screen | `FDE-M08` |
| 3 | Temporary / Incognito Chat | S3 | mode/screen | `FDE-M13` |
| 4 | Quick Model Switcher | S2 | `formSheet` / `AppSheet` | `FDE-M09` |
| 5 | Message Action Sheet | S2 | `AppSheet` | `FDE-M09` |
| 6 | Artifact / Code / Long-Form Reader | S3 | modal | `FDE-M13` |
| 7 | Prompt Templates & Quick Workflows Hub | S3 | screen | `FDE-M13` |
| 8 | Attachment & Multimodal Sheet | S3 | `AppSheet` | `FDE-M15` |
| 9 | Voice Dictation & Live Voice | S3 | modal | `FDE-M15` |
| 10 | Response Branch / Version Switcher | S3 | inline / `AppSheet` | `FDE-M15` |
| 11 | Share-Sheet / Scam-Check Intake | S3 | modal | `FDE-M13` |
| 12 | Model Detail / Model Card | S2 | screen | `FDE-M10` |
| 13 | Download Manager & Queue | S2 | `formSheet` | `FDE-M03` |
| 14 | Wi-Fi / Cellular & Disk Gate | S2 | `formSheet` / `AppSheet` | `FDE-M03` |
| 15 | Storage, Integrity & Cache Manager | S1 | screen | `FDE-M02` |
| 16 | Generation & Inference Parameters | S2 | `formSheet` / `AppSheet` | `FDE-M12` |
| 17 | Device Health, Thermal & Benchmarks | S3 | screen | `FDE-M11` |
| 18 | Import Local Model (BYOM `.gguf`) | S3 | screen | `FDE-M15` |
| 19 | Catalog Update / Offline Status & Empty State | S2 | screen/state | `FDE-M05` |
| 20 | Life Pack Detail & Preview | S2 | screen | `FDE-M10` |
| 21 | Offline Pack Browser & Article Reader | S2 | screen | `FDE-M10` |
| 22 | RAG Citation / Source Viewer | S2 | `AppSheet` | `FDE-M10` |
| 23 | Active Pack Picker (in Chat) | S3 | `AppSheet` | `FDE-M13` |
| 24 | Elder Mode Simplified Home | S3 | screen | `FDE-M11` |
| 25 | Custom Persona / Project Editor | S3 | screen | `FDE-M13` |
| 26 | Kid Mode Parental Controls & PIN Gate | S1 | screen | `FDE-M01` |
| 27 | First Aid / Emergency Quick Card | S1 | `AppSheet` | `FDE-M07` |
| 28 | Branded Cold-Start Splash & Warmup | S1 | screen | `FDE-M07` |
| 29 | Welcome / Value Prop Carousel | S2 | flow | `FDE-M05` |
| 30 | Choose Who's Using Vedok (Profile Step) | S2 | step | `FDE-M05` |
| 31 | Starter Pack Selection & Ready Checklist | S3 | step | `FDE-M13` |
| 32 | Privacy, Trust & Security Center | S3 | screen | `FDE-M04` |
| 33 | Export, Offline Backup & Restore | S3 | screen | `FDE-M13` |
| 34 | On-Device Memory & Saved Instructions | S3 | screen | `FDE-M13` |
| 35 | Accessibility & Reading Preferences | S3 | screen | `FDE-M13` |
| 36 | About, OSS Licenses & Offline FAQ | S3 | screen | `FDE-M11` |
| 37 | App Lock & Privacy Blur | S3 | screen | `FDE-M13` |
| 38 | Error Boundary / OOM & Crash Recovery | S2 | screen | `FDE-M06` |

*Totals: S1 = 4 (`#15,#26,#27,#28`), S2 = 15 (`#1,#2,#4,#5,#12,#13,#14,#16,#19,#20,#21,#22,#29,#30,#38`), S3 = 19 (`#3,#6,#7,#8,#9,#10,#11,#17,#18,#23,#24,#25,#31,#32,#33,#34,#35,#36,#37`) -> **38**.*

---

## 5. 3-Sprint Remediation Roadmap

*(Severity badges stay fixed in Section 1; sprint phasing follows risk/dependency order. Zero findings orphaned.)*

- **Sprint 1 (P0 Field Blockers & Safety) — Completed:**
  - *Scope:* Kid Mode PIN gate, disk cleanup on delete, single-header + visual foundation (`AppSheet`/`formSheet`, icons, haptics, tokens, code Copy bar), dual-key/HTTPS/RAM/backup hardening, backend fleet/pack pipeline blockers, web/CI P0 fixes.
  - *IDs:* `FDE-M01` (#26), `FDE-M02` (#15), `FDE-M04` *(core crypto/HTTPS/backup/2 GB fallback)*, `FDE-M07` (#27, #28), `FDE-M14` *(visual foundation/deps/sheet standard — P1 pulled forward to unblock shell)*, `FDE-B01`, `FDE-B02`, `FDE-B03`, `FDE-B04`, `FDE-B05`, `FDE-W01`, `FDE-W02`, `FDE-O01`, `FDE-O02`.
- **Sprint 2 (Core AI Parity & Offline Reliability) — Completed:**
  - *Scope:* `expo-router/drawer` thread history, global search, quick model/pack switcher & message actions, resumable downloads + Wi-Fi/disk gate, RAG citations + direct pack reader, catalog offline freshness + onboarding, OOM recovery, sampling/telemetry hygiene, SQLite migrations, plus all backend/web/CI P1s.
  - *IDs:* `FDE-M03` (#13, #14), `FDE-M05` (#19, #29, #30), `FDE-M06` (#38), `FDE-M08` (#1, #2), `FDE-M09` (#4, #5), `FDE-M10` (#12, #20, #21, #22), `FDE-M12` (#16), `FDE-M13` *(DB migrations/`busy_timeout`/`withTransactionAsync`)*, `FDE-B06`, `FDE-B07`, `FDE-B08`, `FDE-B09`, `FDE-B10`, `FDE-B11`, `FDE-B12`, `FDE-B13`, `FDE-B14`, `FDE-W03`, `FDE-W04`, `FDE-W05`, `FDE-W06`, `FDE-W07`, `FDE-W08`, `FDE-O03`, `FDE-O04`, `FDE-O05`, `FDE-O06`, `FDE-O07`, `FDE-O08`.
- **Sprint 3 (Fleet Ops, Scale & Differentiators) — Completed:**
  - *Scope:* Crowd/device benchmarks on mobile, Elder simplified home, About/Licenses/FAQ, Privacy Trust Center UI, Incognito chat, Artifact Reader, Prompt Templates, Scam Share Intake, Active Pack Picker, Personas, Starter Pack step, Export/Backup, Memory, A11y slider, App Lock, Voice/OCR/Branches/BYOM, plus all remaining P2s.
  - *IDs:* `FDE-M04` *(#32 Trust Center UI)*, `FDE-M11` (#17, #24, #36), `FDE-M13` *(#3, #6, #7, #11, #23, #25, #31, #33, #34, #35, #37)*, `FDE-M15` (#8, #9, #10, #18), `FDE-B15`, `FDE-B16`, `FDE-B17`, `FDE-B18`, `FDE-W09`, `FDE-W10`, `FDE-W11`, `FDE-O09`, `FDE-O10`.
