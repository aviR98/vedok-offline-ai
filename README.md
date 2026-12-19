# Vedok Offline AI

**No login. No internet needed. Private AI for your whole family.**

Vedok runs quantized open-weight LLMs directly on iOS and Android devices via `llama.rn`, paired with a hardened FastAPI catalog/telemetry control plane and a Next.js web showcase. No accounts exist, and prompts, completions, and chat history never leave the device.

## Family Profiles

| Profile | Purpose | Key Safeguards |
| --- | --- | --- |
| **Standard** | Everyday offline Q&A, summaries, and checklists | Local SQLite threads only, balanced typography |
| **Elder Mode** | Accessible plain-language assistant & offline SMS/WhatsApp scam checker | Forced high-contrast palette, `1.35×` text scale, OTP/link safety reminders |
| **Kid Mode** | Socratic learning tutor & beginner quizzes | PIN-locked exit stored in `expo-secure-store` (device-only, non-backed-up) |

## Monorepo Architecture

```text
vedok-offline-ai/
├── backend/   # Python 3.12 FastAPI control plane (signed manifest/packs, k-anonymous telemetry)
├── mobile/    # Expo SDK 57 (RN 0.86, New Arch) offline AI client + native vedok-file-utils module
├── web/       # Next.js 16 (App Router, Tailwind CSS v4, TS ^6.0.3) landing, benchmarks & privacy
├── docs/      # ARCHITECTURE.md, DECISIONS.md, ROADMAP.md
└── .github/   # ci.yml covering backend, mobile, and web
```

### Packages

- **`backend/`** — Serves `GET /health`, `GET /v1/models/manifest`, `GET /v1/packs`, `POST /v1/telemetry/benchmarks`, and `GET /v1/telemetry/summary`. Fails closed (`503`) if catalog signatures fail verification. Container-ready (`Dockerfile`) and Vercel-ready (`api/index.py`, `vercel.json`).
- **`mobile/`** — On-device inference (`llama.rn`, default `q8_0` KV cache, `n_predict <= 1024`), signed model downloader with RAM/disk guards, streaming SHA-256 verification (`modules/vedok-file-utils`), local SQLite (`vedok.db`), read-only Life Packs (`First Aid & Emergency`, `Student Formulas`, `Offline Basics`), MMKV v4 prefs, and Secure Store Kid Mode PIN.
- **`web/`** — Zero-tracker showcase (`/` with interactive **"Can My Phone Run Vedok?"** RAM checker wired to `GET /v1/models/manifest`), `/benchmarks` (model registry + Recharts telemetry with `<5` sample suppression), and static SSG `/privacy` (Play Data Safety & App Store aligned).

## Security Model

- **Ed25519 + RFC 8785 Signed Catalogs:** Model manifests and Life Pack catalogs carry detached Ed25519 signatures over `rfc8785` canonical JSON bytes. Private keys remain strictly offline; public keys are pinned by `key_id` (`vedok-ed25519-2026-01`). Mobile verifies HTTPS-only URLs, Ed25519 signature, and streaming 1 MB chunked SHA-256 into `.tmp` before atomic move.
- **OS Backup Exclusion:**
  - **Android:** `plugins/withNoBackup.js` enforces `android:allowBackup="false"`, `android:usesCleartextTraffic="false"`, `data_extraction_rules.xml` (API 31+), and `backup_rules.xml` (API <31) across all storage domains.
  - **iOS:** `modules/vedok-file-utils` applies `NSURLIsExcludedFromBackupKey` to downloaded weights, Life Packs, and local databases.
- **Read-Only SQLite Life Packs:** `openPackReadOnly()` enforces `PRAGMA query_only = ON;` so offline knowledge packs cannot be mutated at runtime.
- **Deterministic RAM Guardrails:** Backend filter projections, mobile `deviceGuard`, and web `RamChecker` share identical thresholds: `<50%` OK, `50–60%` warn, `>=60%` hard block.
- **Zero-PII Telemetry:** Opt-in only (`opt_in: true`, strict allowlist, `max_body_size=2048`). Coarse RAM buckets (`<4GB` to `12GB+`), k-anonymous suppression (`sample_count < 5`), and daily-salted HMAC rate-limit keys (zero raw IPs stored or logged).
- **Web Hardening:** `next.config.ts` sets `Content-Security-Policy` (`connect-src` scoped to `NEXT_PUBLIC_API_BASE_URL`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, and `Permissions-Policy`.

## Local Setup & Tests

**Runtimes:** Python `3.12`, Node.js `22.22.3`, npm `10.9.8`.

### Backend (`backend/`)

```bash
cd backend
python3.12 -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env

# Run API
uvicorn app.main:app --reload --no-server-header --no-access-log

# Verify
ruff check .
ruff format --check .
ENV=test pytest -v --strict-markers
pip-audit -r requirements.txt --strict --progress-spinner off
pip-audit -r requirements-dev.txt --strict --progress-spinner off
```

> **macOS Homebrew Python 3.12:** Prefix `pip`/`pytest`/`pip-audit` commands with `DYLD_LIBRARY_PATH=/opt/homebrew/opt/expat/lib` if system `libexpat` lacks `_XML_SetAllocTrackerActivationThreshold`.

### Mobile (`mobile/`)

```bash
cd mobile
npm ci
cp .env.example .env

# Verify
npm run lint
npm test -- --ci
npm audit --audit-level=high
npx expo config --type public
```

### Web (`web/`)

```bash
cd web
npm ci
cp .env.example .env.local   # NEXT_PUBLIC_API_BASE_URL=http://localhost:8000

# Run dev server
npm run dev

# Verify
npm run lint
npm run typecheck
npm run build
npm run test:run
npm audit --audit-level=high
```

## Documentation

Open only the file relevant to your task (minimal context for devs and AI agents):

| File | Scope |
| --- | --- |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Trust boundaries, API contracts, RAM thresholds, verified model/pack catalog, header parity |
| [docs/WORKFLOWS.md](docs/WORKFLOWS.md) | CI jobs, Ed25519 signing CLI, local/deploy flows, AI agent anti-hallucination guardrails |
| [docs/DECISIONS.md](docs/DECISIONS.md) | ADRs (`ADR-001` through `ADR-010`) |
| [docs/ROADMAP.md](docs/ROADMAP.md) | Completed Phases 1–4 + post-MVP backlog |
| [backend/README.md](backend/README.md) | FastAPI layout, env vars, endpoints, test/audit commands |
| [mobile/README.md](mobile/README.md) | Expo SDK 57 layout, native module, backup plugin, storage, constraints |
| [web/README.md](web/README.md) | Next.js 16 layout, routes, security headers, CSS tokens, gotchas |
| [SECURITY.md](SECURITY.md) | Vulnerability reporting, threat model, pre-production checklist |

## License

See [LICENSE](LICENSE).
