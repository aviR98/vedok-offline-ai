---
name: coding-standards
description: Repo-wide coding standards for mobile, web, and backend in vedok-offline-ai.
---

# Repo Coding Standards

- **Mobile (`mobile/`):** Use `StyleSheet.create` + `useMemo(() => createStyles(theme), [theme])` only (colocated `*.styles.js` when >60 lines); zero inline style objects in JSX (`style={{}}`, `contentContainerStyle={{}}`, or objects inside style arrays).
- **Mobile Tokens:** Source all colors, typography, spacing, radii, and border widths from `src/theme/{colors,typography,metrics}.js`.
- **Mobile Safety:** No `console.*` outside `src/utils/logger.js` (`warn`/`error` only); `no-unused-vars` and `react-hooks/exhaustive-deps` are errors.
- **Web (`web/`):** Tailwind utility classes only (inline `style` permitted solely for dynamic runtime chart/progress values); strict TypeScript with no `any`, no unused vars, and no `console.log`.
- **Backend (`backend/`):** Ruff (`E, F, I, B, UP, S, C4, ASYNC, SIM, RUF`) with `S101` ignored in `tests/**/*.py`; Pydantic v2 `extra="forbid"` on request/payload models; explicit return types.
- **Verification:** Run lint, format check, typecheck, and test suite for every touched package before finishing.
