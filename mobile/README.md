# `mobile/` — Expo SDK 57 Offline AI Client

React Native `0.86.3` / Expo `~57.0.34` (New Architecture, Dev Builds / Prebuild — **not** Expo Go).

## Key Files

| Path                        | Responsibility                                                                                                                                                                                                                                  |
| --------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app.config.js`             | Expo config (`app.vedok.offlineai`, `minSdkVersion: 26`, iOS `16.4`, `allowBackup: false`)                                                                                                                                                      |
| `app/`                      | Expo Router screens: `_layout`, `index`, `onboarding`, `chat`, `models`, `profiles`, `settings`, `diagnostics`                                                                                                                                  |
| `modules/vedok-file-utils/` | Local Expo Module (`VedokFileUtilsModule.swift` + `VedokFileUtilsModule.kt`): 1 MB streaming `sha256File(uri)` & iOS `setExcludedFromBackup(uri)`                                                                                               |
| `plugins/withNoBackup.js`   | Config plugin setting Android `allowBackup="false"`, `usesCleartextTraffic="false"`, `data_extraction_rules.xml`, `backup_rules.xml`                                                                                                            |
| `src/config/`               | `api.js` (`EXPO_PUBLIC_API_BASE_URL`), `pinnedKeys.js` (`vedok-ed25519-2026-01`), `profiles.js` (`standard`, `elder`, `kid`)                                                                                                                    |
| `src/services/`             | `CatalogService`, `ModelDownloader` (HTTPS-only → Ed25519 → RAM/disk guard → `.tmp` → SHA-256 → atomic move → backup exclude), `InferenceService` (`llama.rn`, `MAX_TOKENS_CEILING = 1024`, `q8_0` KV), `PackSearchService`, `TelemetryService` |
| `src/storage/sqlite.js`     | `vedok.db` (WAL + FK) + `openPackReadOnly(uri)` (`PRAGMA query_only = ON`)                                                                                                                                                                      |
| `src/storage/mmkv.js`       | `react-native-mmkv` v4 Nitro (`createMMKV()`, `.remove()`) — prefs only                                                                                                                                                                         |
| `src/utils/cryptoVerify.js` | `canonicalize` + `@noble/ed25519` v3 verification matching `backend/tests/fixtures/ed25519_test_vector.json`                                                                                                                                    |
| `src/utils/deviceGuard.js`  | RAM guard (`<0.50` allow, `0.50–0.60` warn, `>=0.60` block) & disk guard (`1.25 * size + 256 MiB`)                                                                                                                                              |
| `src/utils/securePin.js`    | `expo-secure-store` PBKDF2 (`100_000` iters, lockout `5` attempts, `30s`–`15m`)                                                                                                                                                                 |
| `src/theme/`                | `colors.js` (`light`, `dark`, `elderHighContrast`), `typography.js`, `metrics.js`, `ThemeProvider.js`                                                                                                                                           |
| `__tests__/`                | 12 Jest test files covering services, storage, crypto, backup plugin, profiles, PIN, theme, UI                                                                                                                                                  |

## Env & Constraints

- `.env.example`: `EXPO_PUBLIC_API_BASE_URL=https://api.vedok.app`
- Do **not** upgrade to Expo SDK 58 / RN `0.87+` until `llama.rn` drops `RCTCxxBridge` (`mybigday/llama.rn#384`).
- Never store PINs, prompts, or chat history in MMKV.

## Commands

```bash
npm ci
npm run lint
npm test -- --ci
npm run format:check
npm audit --audit-level=high
npx expo config --type public
```
