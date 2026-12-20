---
name: "Vedok — Field-Guide Utility"
description: "Calm, papery, trustworthy design system for Vedok, a private offline AI pocket field guide."
---

## Overview

Vedok is a pocket field guide: warm paper, dark ink, and one forest-green accent. Sitting between **Things 3** (calm grouping, generous space) and **Apple Notes** (content first, zero chrome), it prioritizes legibility, quiet trust, and tactile clarity across Standard, Elder, and Kid modes.

- **Content first:** Assistant replies appear as plain ink text on warm paper, never wrapped in cards or bubbles.
- **Group with whitespace:** Use inset grouped lists with 1px hairline dividers and generous 32px section gaps rather than stacked bordered cards.
- **One primary action:** One filled primary button per screen. Destructive actions use danger-red text; red fill appears only in a final confirmation.
- **One privacy signal:** Show offline status consistently with `WifiOff` + "On this phone", never noisy banners.
- **Do's and Don'ts:**
  - Never use gradients, neon, glow, blur halos, or glassmorphism.
  - Never use emoji, sparkles, or star icons to represent AI.
  - Never use bento grids, dashboard tiles, or cards inside cards.
  - Never use drop shadows on cards or rows (bottom sheets use only a 40% warm scrim and a 1px hairline top edge).
  - Never use boxed or filled icon buttons in top bars.
  - Never use ALL-CAPS eyebrow labels or more than two font weights (400 and 600; 500 for tab labels) on a screen.

## Colors

Warm paper grounds paired with deep ink text and a single forest-green accent. Semantic hues (warning amber, danger red) appear only for real state—never decoratively.

```yaml
colors:
  light:
    background: "#F6F5F1"
    on-background: "#1C1B18"
    surface: "#FFFFFF"
    on-surface: "#1C1B18"
    sunken: "#EEECE6"
    on-sunken: "#1C1B18"
    elevated: "#FFFFFF"
    on-elevated: "#1C1B18"
    primary: "#1D6A4F"
    on-primary: "#FFFFFF"
    primary-pressed: "#15523D"
    on-primary-pressed: "#FFFFFF"
    primary-soft: "#E3EFE8"
    on-primary-soft: "#1D6A4F"
    muted: "#6B6860"
    hairline: "#E4E1D9"
    control-border: "#8C877B"
    warning: "#9A5B07"
    warning-soft: "#FBF0DC"
    on-warning-soft: "#9A5B07"
    danger: "#B3261E"
    on-danger: "#FFFFFF"
    danger-soft: "#FBE9E7"
    on-danger-soft: "#B3261E"
  dark:
    background: "#121211"
    on-background: "#EDEBE5"
    surface: "#1A1A18"
    on-surface: "#EDEBE5"
    sunken: "#302F2B"
    on-sunken: "#EDEBE5"
    elevated: "#242421"
    on-elevated: "#EDEBE5"
    primary: "#6CC79E"
    on-primary: "#0F1A15"
    primary-pressed: "#57B489"
    on-primary-pressed: "#0F1A15"
    primary-soft: "#1B2E25"
    on-primary-soft: "#6CC79E"
    muted: "#A19D93"
    hairline: "#2D2C28"
    control-border: "#6E6A61"
    warning: "#E3A651"
    warning-soft: "#2E2414"
    on-warning-soft: "#E3A651"
    danger: "#F0857C"
    on-danger: "#0F1A15"
    danger-soft: "#3A1D1B"
    on-danger-soft: "#F0857C"
  elder-background: "#FFFFFF"
  elder-ink: "#000000"
  elder-accent: "#004D36"
  elder-on-accent: "#FFFFFF"
  elder-accent-soft: "#E3EFE8"
  elder-sunken: "#ECECEC"
  elder-border: "#000000"
```

## Typography

**IBM Plex Sans** (weights 400 and 600, plus 500 for bottom tab labels) provides warm, legible humanist clarity. **IBM Plex Mono** (400 and 600, tabular figures) aligns file sizes, memory specs, tok/s telemetry, and timestamps cleanly.

Icons: lucide

All icons use Lucide outline style (`stroke-width: 1.75`, rounded caps and joins): `16px` inline/badges, `20px` buttons/rows, `24px` top bar and tabs, `32px` empty states.

```yaml
typography:
  large-title:
    fontFamily: "IBM Plex Sans"
    fontSize: 30px
    fontWeight: 600
    lineHeight: 36px
    letterSpacing: -0.3px
  title:
    fontFamily: "IBM Plex Sans"
    fontSize: 22px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: -0.2px
  headline:
    fontFamily: "IBM Plex Sans"
    fontSize: 17px
    fontWeight: 600
    lineHeight: 24px
  body:
    fontFamily: "IBM Plex Sans"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
  callout:
    fontFamily: "IBM Plex Sans"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 22px
  footnote:
    fontFamily: "IBM Plex Sans"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
  section-label:
    fontFamily: "IBM Plex Sans"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 18px
  tab-label:
    fontFamily: "IBM Plex Sans"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 13px
  mono:
    fontFamily: "IBM Plex Mono"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
  mono-lg:
    fontFamily: "IBM Plex Mono"
    fontSize: 30px
    fontWeight: 600
    lineHeight: 36px
    letterSpacing: -0.3px
  elder-headline:
    fontFamily: "IBM Plex Sans"
    fontSize: 23px
    fontWeight: 600
    lineHeight: 30px
  elder-body:
    fontFamily: "IBM Plex Sans"
    fontSize: 22px
    fontWeight: 400
    lineHeight: 32px
  elder-callout:
    fontFamily: "IBM Plex Sans"
    fontSize: 20px
    fontWeight: 400
    lineHeight: 28px
  elder-footnote:
    fontFamily: "IBM Plex Sans"
    fontSize: 17px
    fontWeight: 400
    lineHeight: 24px
  elder-tab-label:
    fontFamily: "IBM Plex Sans"
    fontSize: 15px
    fontWeight: 500
    lineHeight: 18px
```

## Layout & Spacing

A strict 4px grid governs all mobile (390px) layouts: 20px screen gutters, 12px spacing within a group, and 32px between distinct groups. Interactive rows have a minimum height of 52px and touch targets of at least 44px.

```yaml
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  base: 16px
  gutter: 20px
  lg: 24px
  section: 32px
  xl: 48px
```

## Elevation & Depth

Flat, papery surfaces with zero drop shadows on cards, rows, or bars. Hierarchy is conveyed through warm tonal shifts (`background` → `surface` → `sunken`), 1px hairline dividers (`#E4E1D9` light / `#2D2C28` dark), and generous whitespace. Active selection uses an `accent-soft` fill or a trailing `Check` icon—never a thicker border. Bottom sheets sit over a 40% warm scrim (`rgba(28, 27, 24, 0.40)`) with a 1px hairline top edge.

## Shapes

Consistent, approachable corners: `8px` for badges, `12px` for inset grouped lists, inputs, and buttons, `18px` for user chat bubbles, `20px` for bottom-sheet top corners, and full pills for suggestion and status chips.

```yaml
rounded:
  badge: 8px
  DEFAULT: 12px
  bubble: 18px
  sheet: 20px
  full: 9999px
```

## Motion & Micro-interaction

Motion explains where something came from or confirms an action—never decorates. Animations are calm, short, and never overshoot (`overshootClamping: true` for sheets). Only progress bars, the model warm-up line, the thinking dot, and the streaming caret ever loop.

- **Reduce Motion:** Crossfade of 150ms or less, or instant swap.
- **Elder Mode:** Fades only (no slide offsets), 1.25× slower.
- **Kid Mode:** No celebration effects or confetti.

```yaml
motion:
  micro:
    duration: 120ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  short:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  medium:
    duration: 280ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  long:
    duration: 400ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-enter:
    duration: 280ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone:** Calm, plain-spoken, reassuring, and free of engineering jargon (no "SHA-256", "RAM", or "SQLite" on primary surfaces—use "memory", "signature-checked", and "on this phone").
- **Capitalisation:** Sentence case everywhere—never ALL-CAPS section labels.
- **Labels:** Verb-led outcomes ("Check all files", "Download Llama 3.2 1B · 770 MB", "Call 112").
- **Numbers:** Tabular mono figures for file sizes (`1.04 GB`, `770 MB`), memory (`5.5 GB`), speed (`14 tok/s`), and timestamps (`Today · 9:41`).

## §3.8 Motion & App-Shell Patterns

- **Motion Tokens (§3.8):** `micro` (`120ms`), `short` (`200ms`), `medium` (`280ms`), `long` (`400ms`), `state-change` (`120ms`), `surface-enter` (`280ms`), `surface-exit` (`200ms`) with `cubic-bezier(0.2, 0, 0, 1)` (exit `cubic-bezier(0.3, 0, 1, 1)`), `overshootClamping: true`.
- **Two-Tier Chat Composer:** `rounded-sheet` (`20px`) surface container with `1px` `control-border` (light) / `hairline` (dark), `<textarea rows="2">` on top, and a bottom toolbar housing `+` attach (`AttachSheet`), active Life Pack pill (`QuickSwitchSheet`), offline `mic` (`VoiceInput`), and `arrow-up` send (`ChatStreaming`).
- **3-Tab Bottom Bar:** `12px` (`tab-label`, `font-weight: 500`, `13px` line-height) labels under `24px` Lucide outline icons (`Chat`, `Library`, `Settings`).

## App Icon

- **Asset:** `images/vedok_app_icon.jpg`
- **Mark:** Full-bleed square icon with a deep emerald-to-forest-green diagonal gradient (`#237A5B` to `#114231`) and a centered dimensional folded-paper `V` monogram in warm cream (`#F6F5F1`) with celadon-sage (`#8AD6B3`) inner facets.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **List** → `@components/list.html` — `list-single`, `list-two-line`, `list-leading-icon`, `list-trailing-action`, `list-interactive`, `list-interactive-2`
- **Modal** → `@components/modal.html` — `modal-standard`, `modal-alert`, `modal-drawer`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
