# Security Policy

## Reporting a Vulnerability

Do **not** open public issues for security vulnerabilities. Email `privacy@vedok.app` with reproduction steps and affected package (`backend/`, `mobile/`, or `web/`). Include no personal or device-identifying data.

### Disclosure SLA

- **Acknowledgement:** Within 3 business days of receipt.
- **Triage & status update:** Within 7 business days, including severity and remediation plan.
- **Fix target:** Critical/P0 issues within 14 days; High/P1 within 30 days.
- **Coordinated disclosure:** Up to 90 days from initial report (shorter once a patch ships).
- **PGP key:** Not published yet; avoid attaching sensitive production credentials or user data to email reports.

## Threat Model & Controls

| Area | Control | Source of Truth |
| --- | --- | --- |
| Catalog tampering / downgrade | Detached Ed25519 + RFC 8785 signatures; non-mutating `filter`; backend fails closed (`503`); mobile enforces HTTPS-only + 1 MB streaming SHA-256 into `.tmp` before atomic move | `backend/app/signing.py`, `mobile/src/services/ModelDownloader.js` |
| Cloud backup leakage | Android `allowBackup="false"` + `data_extraction_rules.xml` + `backup_rules.xml` + `usesCleartextTraffic="false"`; iOS `NSURLIsExcludedFromBackupKey` | `mobile/plugins/withNoBackup.js`, `mobile/modules/vedok-file-utils/` |
| Life Pack mutation | Opened via `openPackReadOnly(uri)` enforcing `PRAGMA query_only = ON;` | `mobile/src/storage/sqlite.js` |
| Kid Mode bypass | PBKDF2 (`100_000` iters, random 16 B salt) in `expo-secure-store`, lockout `5` attempts (`30s`–`15m`) | `mobile/src/utils/securePin.js` |
| IP / PII leakage | Daily-salted HMAC-SHA256 `slowapi` key (no raw IP storage/logging); `extra="forbid"`, `strict=True`, `opt_in: true`, coarse RAM buckets, k-anonymous suppression (`<5`) | `backend/app/limiter.py`, `backend/app/schemas/telemetry.py` |
| Web / API hardening | Aligned headers across API, Vercel edge, and web: `CSP` (`upgrade-insecure-requests` on prod web), `Strict-Transport-Security` (prod), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Cross-Origin-Opener-Policy: same-origin` (web), `X-Permitted-Cross-Domain-Policies: none`, `Permissions-Policy: camera=(), microphone=(), geolocation=(), browsing-topics=()`, `max_body_size` caps, prod docs off | `backend/app/middleware.py`, `backend/vercel.json`, `web/next.config.ts` |

## Pre-Production Checklist

- Rotate dev/MVP key `vedok-ed25519-2026-01` to an offline HSM / protected CI signing key and update `backend/app/data/public_keys.json` + `mobile/src/config/pinnedKeys.js`. Keep at least 30 days of catalog TTL remaining (enforced by the `.github/workflows/ci.yml` catalog expiry gate via `python -m scripts.sign_manifest verify`).
- Set `ENV=production`, strong `RATE_LIMIT_SECRET` (>=32 chars), strict `ALLOWED_ORIGINS`, and Redis `RATE_LIMIT_STORAGE_URI` for multi-worker/serverless deploys.
- Replace `InMemoryTelemetryStore` with durable storage before expecting persistent cross-deploy benchmarks.
- Keep `signing.pem`, `.env`, `.env.local`, model weights, and SQLite DBs out of Git.
