# Vedok Offline AI — Workflows & AI Agent Guardrails

Operational runbook for CI, catalog signing, deployment, and token-efficient agent edits.

## 1. CI Pipeline (`.github/workflows/ci.yml`)

- **Trigger:** `push` / `pull_request` on `main` · `permissions: { contents: read }` · `cancel-in-progress: true` · `timeout-minutes: 15`.
- **Runtimes:** Python `3.12`, Node.js `22.22.3`.

| Job | Working Dir | Exact Commands |
| --- | --- | --- |
| `backend` | `backend/` | `pip install -r requirements-dev.txt` → `ruff check .` → `ruff format --check .` → `ENV=test pytest -v --strict-markers` → `pip-audit -r requirements.txt --strict --progress-spinner off` → `pip-audit -r requirements-dev.txt --strict --progress-spinner off` |
| `mobile` | `mobile/` | `npm ci` → `npm run lint` → `npm test -- --ci` → `npm audit --audit-level=high` → `npx expo config --type public` |
| `web` | `web/` | `npm ci` → `npm run lint` → `npm run typecheck` → `npm run build` → `npm run test:run` → `npm audit --audit-level=high` |

> **Important:** `web` runs `typecheck` **before** `build`. Keep `web/next-env.d.ts` committed, or `tsc --noEmit` fails on clean checkout.

## 2. Ed25519 Manifest & Life Pack Signing Flow

Tool: `backend/scripts/sign_manifest.py` (run from `backend/` with `.venv` active).

```bash
# 1. Generate keypair OUTSIDE the repo (writes signing.pem mode 0600 + public.b64)
python -m scripts.sign_manifest keygen --out-dir /secure/offline/dir --key-id vedok-ed25519-YYYY-NN

# 2. Sign unsigned payload JSON -> detached Ed25519 + RFC 8785 envelope
# Note: verified Hugging Face model coordinates are staged in app/data/manifest.hf.payload.json.
# When signing for release, copy/sign it into manifest.payload.json + manifest.json AND sync
# web/src/lib/fallbackData.ts (FALLBACK_MANIFEST_PAYLOAD) so CI catalog parity passes.
python -m scripts.sign_manifest sign \
  --input app/data/manifest.payload.json \
  --key /secure/offline/dir/signing.pem \
  --key-id vedok-ed25519-YYYY-NN \
  --output app/data/manifest.json
# Or omit --key and set VEDOK_MANIFEST_SIGNING_SEED_B64 in environment.

# 3. Verify envelope against keyring JSON, public.b64 file, or raw Base64
python -m scripts.sign_manifest verify \
  --input app/data/manifest.json \
  --pubkey app/data/public_keys.json
# For raw Base64 / public.b64, pass --key-id <id>.
```

**Rotation checklist:** Update `backend/app/data/public_keys.json` (or `MANIFEST_KEY_ID` + `MANIFEST_PUBLIC_KEY_B64`) AND `mobile/src/config/pinnedKeys.js` in sync before signing with a new key ID. Never commit `signing.pem` or seed secrets.

## 3. Local Dev & Deploy Flows

| Target | Local Run | Deploy Config |
| --- | --- | --- |
| `backend/` | `uvicorn app.main:app --reload --no-server-header --no-access-log` | Docker: `backend/Dockerfile` (`python:3.12-slim`, UID `10001`, `--workers 1`). Vercel: `backend/vercel.json` → `api/index.py` (`@vercel/python`). |
| `mobile/` | `npx expo start` / `npx expo run:android` / `npx expo run:ios` (Dev Build required; NOT Expo Go) | `mobile/app.config.js` (`app.vedok.offlineai`, `minSdkVersion: 26`, iOS `16.4`, `allowBackup: false`). |
| `web/` | `npm run dev` (Turbopack, `:3000`; set `NEXT_PUBLIC_API_BASE_URL` in `.env.local`) | Vercel Root Dir = `web`; zero API routes, zero DB, zero cookies. |

## 4. AI Agent Anti-Hallucination Guardrails

Read these facts **instead of guessing** or scanning `node_modules/` / `.venv/` / `.next/`:

| Do NOT assume | Ground truth in this repo |
| --- | --- |
| Expo SDK 58 / Expo Go works | Pinned to Expo `~57.0.34` / RN `0.86.3` (`llama.rn#384` breaks RN `0.87+`). Dev Builds required. |
| `expo-file-system` hashes multi-GB GGUFs | Use `mobile/modules/vedok-file-utils/` (`sha256File`, `setExcludedFromBackup`). |
| `expo-sqlite` has a `readOnly` open flag | Use `openPackReadOnly(uri)` → executes `PRAGMA query_only = ON;`. |
| `react-native-mmkv` uses `new MMKV()` / `.delete()` | v4 Nitro uses `createMMKV()` and `.remove()`. |
| Backend filters `payload.models` / `payload.packs` | Never mutate signed `payload`. Projections belong in unsigned `filter`. |
| RAM guard uses `<= 0.50` for OK | Strict `< 0.50` OK, `>= 0.50 && < 0.60` warn, `>= 0.60` block (shared across backend/mobile/web). |
| `Referrer-Policy` is `strict-origin-when-cross-origin` | Set to `no-referrer` everywhere (`backend/app/middleware.py`, `backend/vercel.json`, `web/next.config.ts`). |
| `vitest.config.ts` uses `esbuild: { jsx: 'automatic' }` | Vitest `5.1.2` uses `oxc`; `esbuild.jsx` fails `tsc --noEmit`. |
| Tailwind v4 `@theme inline` drops CSS vars | Verified emitted in `.next/static/chunks/*.css`; `TelemetryCharts.tsx` uses `var(--color-*)`. |
| macOS Homebrew `python@3.12` runs bare | Prefix `pip`/`pytest`/`pip-audit` with `DYLD_LIBRARY_PATH=/opt/homebrew/opt/expat/lib` if `libexpat` symbol error appears. |
| TypeScript `7.x` works with `eslint-config-next` | Pinned to `^6.0.3` (see ADR-006). |
| Telemetry stores are durable | `InMemoryTelemetryStore` reports `"persistence": "ephemeral-memory"`. |
| Global git identity is right for push | Repo-local config uses `git@github-personal:aviR98/vedok-offline-ai.git`. |
