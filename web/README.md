# `web/` — Next.js Showcase, Benchmarks & Privacy

Next.js `16.5.3` (App Router, Turbopack), React `19.3.1`, Tailwind CSS `4.3.5`, TypeScript `^6.0.3`, Recharts `3.11.3` (`overrides.react-is: "19.3.1"`), Vitest `5.1.2`. Zero API routes, zero DB, zero cookies/trackers.

## Routes & Key Files

| Path                                           | Responsibility                                                                                                                                                               |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `next.config.ts`                               | Security headers: `CSP` (`connect-src 'self' <apiOrigin>`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer`, `Permissions-Policy` |
| `src/app/globals.css`                          | Tailwind v4 `@theme inline` tokens synced with `mobile/src/theme/colors.js`                                                                                                  |
| `src/app/page.tsx`                             | `/` — Hero, trust pillars, 3 Family Profiles, 3 Life Packs, `<RamChecker />`                                                                                                 |
| `src/app/benchmarks/page.tsx`                  | `/benchmarks` — Signed model registry + `<BenchmarksView />`                                                                                                                 |
| `src/app/privacy/page.tsx`                     | `/privacy` — Static SSG (`force-static`) Play Data Safety & App Store privacy policy                                                                                         |
| `src/components/RamChecker.tsx`                | Interactive RAM check wired to `GET /v1/models/manifest` with offline fallback                                                                                               |
| `src/components/BenchmarksView.tsx`            | Model table + telemetry filters + `<5` sample k-anonymous empty state                                                                                                        |
| `src/components/TelemetryCharts.tsx`           | Recharts (`ssr: false` dynamic import) using emitted `var(--color-*)` tokens                                                                                                 |
| `src/lib/{types,ramGuard,fallbackData,api}.ts` | Typed API client (`4s` abort timeout, runtime shape validation), parity RAM math, static snapshot                                                                            |
| `src/__tests__/`                               | 4 Vitest + RTL files (`api`, `RamChecker`, `BenchmarksView`, `privacy`) — 14 tests                                                                                           |

## Env & Gotchas

- `.env.example`: `NEXT_PUBLIC_API_BASE_URL=http://localhost:8000` (copy to `.env.local`).
- Keep `next-env.d.ts` committed (CI runs `npm run typecheck` before `npm run build`).
- Vitest `5.1.2` uses `oxc`; do **not** add `esbuild: { jsx: 'automatic' }` to `vitest.config.ts`.
- Dark-mode token overrides are not yet wired in `globals.css` (light + `dark-*` hero tokens emitted).

## Commands

```bash
npm ci
npm run dev          # Turbopack dev server (:3000)
npm run lint         # ESLint 10
npm run typecheck    # tsc --noEmit
npm run build        # Static prerender verification
npm run test:run     # Vitest single run
npm run format:check # Prettier
npm audit --audit-level=high
```
