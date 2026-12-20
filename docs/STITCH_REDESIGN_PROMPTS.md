# Vedok — Google Stitch Redesign Prompt Pack

A ready-to-paste prompt pack for **Google Stitch (Mobile App mode)**, built from a read-only audit of `mobile/` on 2026-12-20. No application code was changed.

**How to use**

1. Pick the light (§4.1) or dark (§4.2) **Global Style Prefix**.
2. Paste the prefix, a blank line, then one **screen prompt** (§5). Send.
3. Refine with the **polish prompts** under that screen, one at a time, in order.
4. To redesign from a screenshot, attach a screenshot of the current screen and add this line before the prefix:
   `Redesign the attached screen of the Vedok app. Keep its purpose and content, replace its visual design with the brief below.`

Stitch draws with its own icon set. Every icon below gives the Lucide name (what we will ship) plus a short description of its shape, so Stitch can match it.

---

## 1. Navigation map (current)

The app is a **flat `expo-router` Stack**: no tabs, no drawer, no `formSheet` routes ([_layout.js](../mobile/app/_layout.js)). Overlays are React Native `Modal`s: `AppSheet` (bottom sheet) and `PinModal` (centered card).

```
index (warmup gate) ──► /onboarding   (no model installed)
                   └──► /chat         (model installed; root — back button hidden)
/chat custom top bar ──► /models ──► /storage
                     ├─► /profiles
                     └─► /settings ──► /storage
                                  └─► /diagnostics (hidden: tap version 5×)
Overlays: AppSheet → Emergency Quick Card, Delete confirm (Models, Storage)
          PinModal → Kid Mode gate on Models / Settings / Profiles / Storage / Clear history
```

### Core screens (ranked by reachability; there is no analytics data)

| # | Screen | Why it's high-traffic |
|---|---|---|
| 1 | Chat (`/chat`) | Every returning launch lands here ([index.js](../mobile/app/index.js)). |
| 2 | Onboarding (`/onboarding`) | Every first launch and every "no model" state. |
| 3 | Models & Packs (`/models`) | Opened from the chat top bar and from onboarding. |
| 4 | Family Profiles (`/profiles`) | Family switching (Standard / Elder / Kid). |
| 5 | Settings (`/settings`) | Opened from the chat top bar. |
| 6 | Storage & Integrity (`/storage`) | Reached from both Models and Settings. |
| 7 | Emergency Quick Card + Parent PIN (overlays) | Safety-critical; shown every time the First Aid pack or Kid Mode is in use. |

Left out: the warmup screen (shown for seconds) and Diagnostics (a hidden developer screen).

---

## 2. UI debt audit: what makes Vedok look AI-generated

**What's already fine:** no emoji, no gradients, no drop shadows, one icon library (`lucide-react-native`), theme tokens everywhere, and 44pt / 56pt (Elder) minimum touch targets on almost every control. The "AI-generated" look comes from **layout and hierarchy**, not from decoration.

### 2.1 Icons

| Issue | Where |
|---|---|
| No `strokeWidth` is set anywhere, so icons use Lucide's default 2px. Sizes are ad hoc: 12, 14, 16, 18, 20, 24, 36. There is no icon-size token. | all files |
| Most actions have no icon: Download, Use Model, Verify, Set / Update PIN, Clear Kid PIN, Clear Chat History, profile switch, pack chips, quick-action chips. Only about a third of buttons have one. | Models, Storage, Settings, Profiles, Chat |
| In Kid Mode, the Models (`Cpu`) and Settings (`Settings`) buttons both turn into identical `Lock` icons side by side, so the user can't tell which is which. | [ChatScreen.js](../mobile/src/screens/ChatScreen.js) top bar |
| Empty states have no icon or visual anchor: the chat empty state and Storage's "No offline models…". | Chat, Storage |
| The brand mark is a `ShieldCheck` in a filled green square, which reads as a generic security app. | [index.js](../mobile/app/index.js) |
| Status feedback (`statusMessage`, `statusNote`) is bare colored text with no icon, placed at the top of a scroll view or above the composer, so it's easy to miss. | Models, Storage, Chat |

### 2.2 Surfaces, borders and color

| Issue | Where |
|---|---|
| **Card soup.** Every screen is a vertical stack of identical bordered cards (radius 16, 1px border), each with its own full-width button. Settings uses cards as section containers that hold more buttons. | Models, Profiles, Settings, Storage, Onboarding |
| **Card-in-card nesting.** The Emergency sheet puts a bordered amber card inside a bordered sheet. Settings puts a warning row inside a section card. Onboarding puts a tinted RAM banner above a stack of cards. | [DisclaimerBanner.js](../mobile/src/components/DisclaimerBanner.js), Settings, Onboarding |
| **Chip overload in chat.** Up to three horizontal strips stack up: disclaimer pill, pack chips (green), and quick-action chips (orange). A status note sits above the composer. That's about 5 rows of chrome around the input, with two competing pill color systems. | [ChatScreen.styles.js](../mobile/src/screens/ChatScreen.styles.js) |
| **Boxed toolbar icons.** Each of the 4 chat header icons sits in a filled, bordered square, which makes the bar look like a form. 4 × 44pt + gaps = 188pt of 390pt, so the model name truncates. | `iconBtn` style |
| Heavy semantic color. Storage puts a filled red Delete button on every row. `dangerPressed` is identical to `danger`, so there's no press feedback. The disclaimer banner uses a 2px amber border. | Storage, [AppButton.js](../mobile/src/components/AppButton.js) |
| The active state is shown by changing border width 1→2px, which causes a 1px layout jump and a heavy outline. | Models `cardActive`, Profiles `cardActive` |
| Low-contrast control boundaries. The hairline `#D5DDD2` on `#FFFFFF` is about 1.4:1, and the chat input's only boundary is a `#ECEFE9` fill on white (about 1.2:1). WCAG 1.4.11 asks for 3:1 on input boundaries. | Chat composer, pack chips |

### 2.3 Typography and hierarchy

| Issue | Where |
|---|---|
| **Duplicate titles.** The native header title is followed by a 28pt bold in-body headline that repeats it ("Settings" twice), and sometimes the two names differ ("Models & Packs" in the header, "Models & Life Packs" in the body). This wastes about 90pt per screen. | Models, Storage, Profiles, Settings, Diagnostics |
| **Weight inflation.** `title`, `headline` and `display` are all 700; every section and card title is 600 or 700. Everything shouts, so nothing leads. | [typography.js](../mobile/src/theme/typography.js) |
| Important information is set in 12pt caption: the active model name in the chat bar, size and RAM meta, status notes, privacy captions. | Chat, Models, Onboarding |
| Every chat bubble repeats a sender label ("You" / "Vedok (Offline)"). | [ChatBubble.js](../mobile/src/components/ChatBubble.js) |
| `fontFamily: 'monospace'` is an Android alias. iOS has no font with that name, so numbers in the Storage and Diagnostics tables don't align. | typography.js:58 |
| Engineering jargon in consumer copy: "Ed25519 signatures and streaming SHA-256 checksums", "Orphan .tmp Files", "Read-only SQLite", "Re-run SHA-256 Verification", "Active in RAM". The audience includes elders and kids. | Models, Storage |
| System font only, with no typographic character. | — |

### 2.4 Spacing, touch targets and navigation

| Issue | Where |
|---|---|
| Spacing tokens exist (4/8/12/16/24/32), but card padding varies (12 in Models and Storage, 16 or 24 in Onboarding and Profiles), and the gap is 16 both within a group and between groups, so there's no rhythm. | screen styles |
| The Settings version row is about 40pt tall (12pt padding + 16pt caption line height): below 44pt. | [SettingsScreen.styles.js:56](../mobile/src/screens/SettingsScreen.styles.js) |
| The theme picker is three full `AppButton`s acting as a fake segmented control; one is filled green, so it looks like a call to action. | [SettingsScreen.js](../mobile/src/screens/SettingsScreen.js) |
| Two header systems: Chat draws a custom bar; every other screen uses the native stack header. There's no persistent navigation, and Storage has two entry points. | [_layout.js](../mobile/app/_layout.js) |

---

## 3. Design system: "Field-guide utility"

### 3.1 Direction

**Calm, papery, quiet, trustworthy, tactile.** Vedok is a pocket field guide: warm paper, dark ink, one forest-green accent. It sits between **Things 3** (calm grouping, generous space) and **Apple Notes** (content first, no chrome). The green carries over from the current brand. Everything else gets quieter.

**Principles**

1. Content first. Assistant replies are plain text on paper, not cards.
2. Group with whitespace and inset grouped lists, not with stacked cards.
3. One filled primary button per screen. Destructive actions are red text; red fill appears only in a final confirmation.
4. Show privacy with one consistent signal (`WifiOff` + "On this phone"), not banners.
5. Plain words in the UI; technical detail goes one level down.

### 3.2 Negative constraints (strict)

- No gradients of any kind, especially purple, blue or violet "AI" gradients.
- No neon, glow, blur halos or glassmorphism.
- No emoji in the UI. No sparkles or star icons to mean "AI".
- No bento grids, dashboard tiles, or cards inside cards.
- No drop shadows on cards or rows (only bottom sheets get a scrim).
- No boxed or filled icon buttons in top bars.
- No ALL-CAPS eyebrow labels. No more than two font weights on one screen.

### 3.3 Color tokens

| Role | Light | Dark | Replaces (`colors.js`) |
|---|---|---|---|
| Background | `#F6F5F1` | `#121211` | `background` |
| Surface (rows, composer) | `#FFFFFF` | `#1A1A18` | `surface` |
| Sunken (chips, segmented track, keypad keys) | `#EEECE6` | `#302F2B` | `surfaceAlt` |
| Elevated (sheets, dialogs) | `#FFFFFF` | `#242421` | `surfaceElevated`, `sheetSurface` |
| Ink text | `#1C1B18` | `#EDEBE5` | `text` |
| Muted text | `#6B6860` (5.1:1 on bg) | `#A19D93` (6.9:1) | `textSecondary` |
| Hairline border (decorative) | `#E4E1D9` | `#2D2C28` | `border` |
| Control border (inputs, ≥3:1) | `#8C877B` | `#6E6A61` | `borderStrong` |
| Primary accent | `#1D6A4F` | `#6CC79E` | `primary` |
| On-accent (text/icons on accent and danger red) | `#FFFFFF` (6.4:1) | `#0F1A15` (8.7:1; 6.9:1 on danger red) | `textInverse` |
| Primary pressed | `#15523D` | `#57B489` | `primaryPressed` |
| Accent soft | `#E3EFE8` | `#1B2E25` | `primarySoft` |
| Success | uses Primary accent | uses Primary accent | `success` |
| Warning | `#9A5B07` on `#FBF0DC` | `#E3A651` on `#2E2414` | `warning`, `warningSoft` |
| Danger | `#B3261E` on `#FBE9E7` | `#F0857C` on `#3A1D1B` | `danger`, `dangerSoft` |
| Scrim | `rgba(28,27,24,0.40)` | `rgba(0,0,0,0.60)` | `scrim` |

The `orange accent` used for quick-action chips is retired; chips use Sunken + Ink. **Elder Mode** keeps the current `elderHighContrast` palette (pure black on white, `#004D36` accent), 1.35× type and 56pt targets.

### 3.4 Typography: IBM Plex Sans + IBM Plex Mono

| Style | Size / line height | Weight | Use |
|---|---|---|---|
| Large title | 30 / 36 | 600 | Screen title (collapses on scroll) |
| Title | 22 / 28 | 600 | Sheet titles, onboarding headline |
| Headline | 17 / 24 | 600 | Row titles, top-bar model name |
| Body | 16 / 24 | 400 | Chat text, descriptions |
| Callout | 15 / 22 | 400 | Row descriptions |
| Footnote | 13 / 18 | 400 | Meta lines, group footers (muted) |
| Section label | 13 / 18 | 600 | Group headers, sentence case, muted |
| Tab label | 11 / 13 | 500 | Bottom tab bar only |
| Mono | 13 / 18 | 400, tabular | Sizes, memory, tok/s, timestamps |

Use only weights 400 and 600 (500 for tab labels). Nothing smaller than 13pt except tab labels. Elder Mode multiplies by 1.35 (body becomes 21.6pt). Plex Mono fixes the iOS `monospace` fallback.

### 3.5 Spacing, radii, elevation

- **4pt grid:** 4 · 8 · 12 · 16 · 20 · 24 · 32 · 48. Screen gutter **20**. Within a group **12**. Between groups **32**.
- **Rows:** minimum height 52. Touch targets ≥ **44** (Elder **56**).
- **Radii:** 8 badges · 12 rows, inputs, buttons · 18 chat bubbles · 20 sheet top corners · pill chips.
- **Elevation:** none on content. Sheets use only the scrim plus a 1px hairline on top.
- **Active state:** accent-soft fill or a trailing `Check` icon. Never change border width.

### 3.6 Iconography: `lucide-react-native` (already installed, v1.94)

Outline only, **strokeWidth 1.75**, rounded caps. Sizes: **16** inline/badges · **20** buttons and rows · **24** top bar and tabs (Elder 28) · **32** empty states. Color follows the text it sits next to. All names below are verified against the installed package.

| Surface | Icon (Lucide) | Meaning |
|---|---|---|
| Tab: Chat | `MessageSquare` | Conversation |
| Tab: Library | `Library` | Models & Life Packs |
| Tab: Settings | `Settings` | Preferences |
| Kid Mode tab lock | `LockKeyhole` (12pt badge) | Needs parent PIN |
| Top bar: new chat | `SquarePen` | Start fresh thread |
| Top bar: profile switcher | avatar initial + `ChevronDown` | Opens profile sheet |
| Offline status | `WifiOff` | "On this phone" |
| Library: check for updates | `RefreshCw` | Refresh signed catalog |
| Library: storage | `HardDrive` | Opens Storage |
| Phone memory | `MemoryStick` | Device RAM fact |
| Model row | `Cpu` | AI model |
| Download | `Download` | Get model or pack |
| Fits / verified | `CircleCheck` | Good state |
| May slow phone | `Gauge` | Warning state |
| Too large / mismatch | `TriangleAlert` | Blocked or failed |
| Not checked | `CircleDashed` | Idle state |
| Remove | `Trash2` | Delete file |
| Clean up downloads | `Eraser` | Remove leftover temp files |
| Verify all | `ShieldCheck` | Integrity check |
| Pack: First Aid | `HeartPulse` | First Aid & Emergency |
| Pack: Student Formulas | `Sigma` | Formulas |
| Pack: Offline Basics | `Wrench` | Practical checklists |
| Profile: Standard / Elder / Kid | `User` / `Glasses` / `Backpack` | Profile identity |
| Parent PIN | `KeyRound` | PIN settings |
| Theme | `SunMoon` | Appearance |
| Anonymous benchmarks | `Activity` | Speed telemetry |
| Family profiles row | `Users` | Profiles |
| Send / Stop | `ArrowUp` / `Square` (filled) | Composer |
| Copy / Regenerate | `Copy` / `RefreshCw` | Message actions |
| Quick actions | `ListChecks`, `TextQuote`, `ShieldQuestion`, `Lightbulb`, `PencilLine`, `CircleHelp` | Per-profile shortcuts |
| Emergency call | `Phone` | Dialer |
| Close sheet / keypad delete | `X` / `Delete` | Dismiss / backspace |
| Row disclosure | `ChevronRight` | Push screen |
| Empty chat | `MessageSquareDashed` (32pt) | Nothing yet |

### 3.7 Proposed navigation (what the prompts draw)

A **3-tab bottom bar**: **Chat · Library · Settings**. Profiles move to an avatar chip in the chat top bar that opens a **bottom sheet**. Storage is pushed from Library (top-right `HardDrive`) and from Settings. In Kid Mode, Library and Settings show a `LockKeyhole` badge and open the PIN sheet. Diagnostics stays hidden. *Implementing this means adding an `expo-router` `(tabs)` group; no code has been changed yet.*

### 3.8 Motion and transitions

*Stitch draws still screens, so this section is a spec for building the app, not something to paste into Stitch. The **transition pack** (T1–T7) covers movement between screens and layers. The **animation pack** (A1–A18) covers motion inside a screen.*

**Principles**

1. Motion explains where something came from or confirms an action. It never decorates.
2. Calm, not bouncy. Animations are short and don't overshoot. Only progress bars, the model warm-up line (A4), the thinking dot and the streaming caret ever loop.
3. Nothing moves the layout under the user's finger. State changes crossfade in place; buttons keep their size.
4. Every animation has a Reduce Motion fallback (a crossfade of 150ms or less, or no animation). **Elder Mode** uses fades only, with no slide offsets, and runs 1.25× slower. **Kid Mode** adds no celebration effects.
5. Haptics go with meaning, not with every tap. The existing `triggerHaptic` types (`selection`, `light`, `success`, `warning`) are enough.

**Tokens**

| Token | Value | Use |
|---|---|---|
| `micro` | 120ms | Press states, icon swaps, chip and segment selection |
| `short` | 200ms | Fades, content swaps, new messages, toasts |
| `medium` | 280ms | Sheet enter, large state changes |
| `long` | 400ms | Only the launch → Chat/Onboarding handoff |
| `ease.standard` | `cubic-bezier(0.2, 0, 0, 1)` | Anything entering or moving |
| `ease.exit` | `cubic-bezier(0.3, 0, 1, 1)`, at about 70% of the enter duration | Anything leaving |
| `spring.sheet` | damping 26, stiffness 260, mass 1, `overshootClamping: true` | Sheet settle and drag release |
| `offset.enter` | 8pt | The only slide distance used for in-place enters |

**Transition pack: moving between screens and layers**

| # | Pattern | Motion | Reduce Motion | Haptic |
|---|---|---|---|---|
| T1 | Stack push (Library → Storage, Settings → Storage) | Native platform push; the large title collapses natively | `animation: 'fade'` | — |
| T2 | Tab switch | Content crossfades over `micro`; the tab icon and label tint changes over `micro`. No sliding between tabs. | Instant | `selection` |
| T3 | Bottom sheets (Profiles, Emergency card, Remove, PIN) | Sheet rises with `spring.sheet`; scrim fades 0 → 40% over `short`. Drag down to dismiss (velocity > 800pt/s or past 35% of height). The first-time Emergency card can't be dragged away. | Sheet and scrim fade over 150ms | `light` on dismiss (already in `AppSheet`) |
| T4 | Kid Mode locked tab | Tapping Library or Settings opens the PIN sheet (T3) instead of switching tabs. On success the sheet closes first, then the tab switches (T2), so two animations never overlap. | As T2 and T3 | `warning` on a wrong PIN |
| T5 | Launch → Chat or Onboarding | The splash holds until the app is ready, then the brand header (`BookOpen` + "Vedok") crossfades into the destination screen over `long`. No bouncing spinner. | Instant | — |
| T6 | Onboarding → Chat after the first download | Onboarding fades out over `short`, and the Chat empty state fades in over `long`. The keyboard doesn't open by itself. | Instant | `success` (download done) |
| T7 | Theme or profile change | Instant swap, with no color animation (animating the theme forces a full repaint and looks glitchy on lower-end Android phones). | — | `selection` |

**Animation pack: motion inside a screen**

| # | Pattern | Motion | Reduce Motion | Haptic |
|---|---|---|---|---|
| A1 | Press feedback | Buttons scale to 0.98 and switch to their pressed color over `micro` (this also fixes `dangerPressed` being the same as `danger`). List rows highlight with the sunken color immediately and fade back over `short`; rows don't scale. | Color change only | — |
| A2 | Chip and segmented control selection | The selected segment slides under its label over `short`; chip fill crossfades over `micro`. | Instant | `selection` |
| A3 | Pack context chip (Chat) | Choosing a pack fades the chip in and scales it 0.95 → 1 over `micro`. Clearing it fades it out and the row collapses over `short`, so the messages slide up instead of jumping. | Fade only | `selection` |
| A4 | Model warm-up (Chat top bar) | While the model loads into memory, the status line reads "Loading Qwen 2.5 1.5B…" and an indeterminate 2pt accent line runs under the top bar; Send is disabled. When loading finishes, the line fades out and the status crossfades to "Offline · On this phone". | Still line at 30% opacity plus the text | — |
| A5 | User message sent | Bubble fades in and slides up 8pt over `short` with `ease.standard`. The list scrolls to it only if the user was within 80pt of the bottom. | Fade only | `light` (already in place) |
| A6 | Thinking → streaming → done | The existing "Thinking offline…" dot pulses until the first token arrives, then gives way to a 2pt accent caret that blinks every 530ms. When the reply finishes, the caret disappears and the meta row (sources, tok/s, Copy, Regenerate) fades in over `short`. Text never animates word by word beyond the real token stream. | Static dot, static caret | — |
| A7 | Send ↔ Stop button | The icon crossfades and scales 0.8 → 1 over `micro`; the button stays the same size. | Instant swap | `light` / `warning` (already in place) |
| A8 | Copy confirmation | `Copy` crossfades to an accent `Check` for 1.8s, then back (the same timing code blocks already use). | Instant swap | `selection` (already in place) |
| A9 | Empty state → first message | The empty-state block fades out over 150ms while the first message enters as in A5. | Instant | — |
| A10 | Keyboard and composer | The composer moves with the system keyboard, using the keyboard's own timing and curve, with no extra animation layered on top. | System behavior | — |
| A11 | Download progress | The bar animates linearly between progress updates over 200ms so it never jumps. When the download finishes, the bar fades out and the row status crossfades to `CircleCheck` "In use" or "Installed". | The bar moves in steps | `success` on finish |
| A12 | List changes after download or removal | A finished download moves from "Available" to "On this phone" with a layout transition over `medium`. A removed row fades out while its height collapses over `short`, and the rows below slide up. | Instant | `success` (already in place) |
| A13 | Pull to refresh (Library) | Native `RefreshControl` in the accent color. No custom spinner. | Native | — |
| A14 | Integrity check | Each row's status icon crossfades `CircleDashed` → `CircleCheck` or `TriangleAlert` as its file finishes. The single progress line on "Check all files" fills over the run. No spinner on every row. | Instant swap | `success` or `warning` at the end (already in place) |
| A15 | Storage usage bar | When the screen opens, the bar segments grow once from 0 to their values over `medium`. After a removal they slide to the new widths over `short`. | Shown at final widths | — |
| A16 | PIN entry | Each dot fills with a 0.6 → 1 scale over `micro`. A wrong PIN shakes the dots sideways (±6pt, 3 cycles, 300ms), then clears them. The lockout countdown just ticks, with no animation. | No shake; dots flash danger red for 200ms | `warning` on a wrong PIN |
| A17 | Status toast (replaces the bare `statusMessage` text) | A pill appears above the tab bar: fades in and rises 8pt over `short`, stays 3s, leaves over 150ms. Icon is `CircleCheck` or `TriangleAlert`. It's also read aloud with `announceForAccessibility`. | Fade only | Matches the outcome |
| A18 | Switches | Native iOS and Android switch animation; no custom thumb. | Native | `selection` |

**Banned motion:** overshooting or bouncy springs, parallax, confetti or celebrations, shimmer or gradient "AI thinking" effects, typewriter effects on text that has already arrived, centered scale-in modals (sheets always come from the bottom), and any decorative loop.

---

## 4. Global Style Prefix

### 4.1 Light (117 words)

```
Mobile app UI, iOS style, iPhone 390×844. App: Vedok, a private AI assistant that runs fully offline. Mood: calm, papery, quiet, trustworthy; a pocket field guide in the spirit of Things 3 and Apple Notes. Palette: background #F6F5F1, surface #FFFFFF, elevated #FFFFFF, sunken #EEECE6, ink text #1C1B18, muted text #6B6860, hairline #E4E1D9, control border #8C877B, forest-green accent #1D6A4F, on-accent #FFFFFF, accent soft #E3EFE8, warning #9A5B07, danger red #B3261E. Type: IBM Plex Sans, weights 400 and 600 only; IBM Plex Mono for sizes and numbers. Icons: outline, 1.75px stroke, rounded caps, Lucide style. Corners 12px, sheets 20px, chips pill. 44pt tap targets. Never: gradients, purple or blue, glow, emoji, sparkles, shadows on cards, bento grids, cards inside cards.
```

### 4.2 Dark (117 words)

```
Mobile app UI, iOS style, iPhone 390×844, dark mode. App: Vedok, a private AI assistant that runs fully offline. Mood: calm, quiet, trustworthy; a pocket field guide at night, in the spirit of Things 3 and Apple Notes. Palette: background #121211, surface #1A1A18, elevated #242421, sunken #302F2B, ink text #EDEBE5, muted text #A19D93, hairline #2D2C28, control border #6E6A61, green accent #6CC79E, on-accent #0F1A15 (also on danger red), accent soft #1B2E25, warning #E3A651, danger red #F0857C. Type: IBM Plex Sans, weights 400 and 600 only; IBM Plex Mono for numbers. Icons: outline, 1.75px stroke, Lucide style. Corners 12px, sheets 20px, chips pill. 44pt tap targets. Never: gradients, purple or blue, glow, emoji, sparkles, shadows, bento grids, nested cards.
```

---

## 5. Core screen prompts

### Screen 1: Chat (Home)

```
Mobile app UI (iOS style) — Chat / Home screen of Vedok, an offline AI assistant.

Screen goal: Ask a question and read a clear answer, while always seeing which model is answering and that nothing leaves the phone.

Layout and hierarchy, top to bottom:
1. Sticky top bar, 56pt tall, page background, hairline divider below. Left: profile switcher — only a 28pt circle avatar in accent-soft fill with the letter "S" in accent green, followed by a small ChevronDown (chevron pointing down); no name label. Center: two lines — "Qwen 2.5 1.5B" in 17pt semibold ink; below it a 13pt muted status line with a 14pt WifiOff icon (wifi arcs with a slash) and the words "Offline · On this phone". Right: one plain SquarePen icon (square with a pen) for new chat — 44pt tap area, no box, no fill, no border.
2. Context row under the bar, 20pt side gutters: one pill chip in accent-soft fill with a 16pt HeartPulse icon (heart with a pulse line), "First Aid & Emergency", and a small X to clear it. To its right, a quiet text link in warning amber: TriangleAlert icon + "Emergency card" + ChevronRight.
3. Message list on the page background, 20pt gutters, 24pt between message pairs, no sender labels, no avatars.
   - Centered timestamp: "Today · 9:41" in 13pt mono muted.
   - User message: right-aligned bubble, accent green fill, on-accent 16pt text, 18pt corner radius, max 80% width.
   - Assistant message: NO bubble and NO card — plain 16pt ink text on the page background, full width, with bold text and a numbered list. Under it, a quiet meta row in 13pt mono muted: "From First Aid & Emergency · 3 sources · 14 tok/s", then two 20pt ghost icon buttons: Copy (two overlapping squares) and RefreshCw (circular arrows).
4. Composer pinned to the bottom on a surface background with a hairline top border: first a row of two suggestion chips (sunken fill, pill, 15pt ink): ListChecks icon "Make checklist", TextQuote icon "Summarize text". Below, a surface input field with a 1px control border and 12pt radius, placeholder "Ask Vedok offline…", with a 36pt circular accent-green send button holding an on-accent ArrowUp icon at the field's right edge.
5. Bottom tab bar, surface, hairline top border, 3 tabs with 24pt icons and 11pt labels: MessageSquare "Chat" (active: accent green icon and label), Library (books on a shelf) "Library", Settings (gear) "Settings" (inactive: muted). No pill indicator, no fill.

Real content:
User: "My son touched a hot pan. What do I do right now?"
Vedok: "**Cool the burn first.**
1. Hold it under cool — not ice-cold — running water for 20 minutes.
2. Take off rings or tight clothing near the area before it swells.
3. Cover it loosely with cling film or a clean, non-fluffy cloth.
Call 112 if the burn is bigger than his palm, on the face or hands, or blistering badly."
The reply is complete and the composer is idle: the send button shows the on-accent ArrowUp.
```

**Polish prompts**

```
Show the empty state of this screen: no messages, no context chip. Center a 32pt muted MessageSquareDashed icon (dashed speech bubble), then "Ready, fully offline" in 22pt semibold ink and "Your chats stay on this phone. Try a suggestion below." in 15pt muted. Keep the composer and tab bar unchanged.
```

```
Switch this screen to Kid Mode: avatar letter "K" (still no name label), suggestion chips become PencilLine "Guide my homework" and CircleHelp "Quiz me", and the Library and Settings tab icons each get a 12pt LockKeyhole badge at their top-right corner. Change nothing else.
```

```
Switch this screen to Elder Mode: pure white background, black #000000 text, accent #004D36, all text 1.35× larger, top-bar and tab icons 28pt, tap targets 56pt. Suggestion chips become ShieldQuestion "Check SMS for scam" and Lightbulb "Explain simply". Keep the same layout.
```

```
Show the active streaming state: below the last reply, add the user message "It's red but there are no blisters." and Vedok's reply still being written — "That sounds like a minor burn. Keep cooling it, then…" ending in a thin accent-green caret — with no meta row under it yet. The send button shows a filled Square (stop) icon instead of ArrowUp. Change nothing else.
```

---

### Screen 2: Onboarding (Choose your offline model)

```
Mobile app UI (iOS style) — First-run onboarding screen of Vedok, an offline AI assistant.

Screen goal: Pick one AI model that fits this phone and download it, trusting that everything stays private and works without internet afterwards.

Layout and hierarchy, top to bottom:
1. No navigation bar. 24pt below the status bar, a quiet brand header on the 20pt gutter, left-aligned: a 24pt BookOpen icon (open book) in forest-green accent, 1.75px outline, then 8pt later the wordmark "Vedok" in IBM Plex Sans 600, 20pt, ink. No box, tile, badge or background behind the mark. Then 40pt of space.
2. Title block, 20pt gutters, left-aligned: "Private AI that stays on your phone" in 30pt semibold ink, two lines. Below, 16pt muted body: "No account. No cloud. Once a model is saved, Vedok works in airplane mode." Then a single inline fact line (no box, no banner): 16pt MemoryStick icon (RAM stick) + "This phone has 5.5 GB of memory — we only suggest models that fit." in 15pt muted.
3. Section label "Recommended for this phone" (13pt semibold muted, sentence case), 32pt above it.
4. One inset grouped list (single surface container, 12pt radius, hairline divider between rows — NOT separate cards), two selectable rows, each 20pt padding:
   - Row 1, selected: filled accent-green radio on the left. "Fast & light" 17pt semibold ink, small accent-soft badge "Recommended". Second line "Llama 3.2 1B Instruct" 15pt muted. Third line "Quick everyday answers, easy on battery." 15pt ink. Meta line in 13pt mono muted: "770 MB download · needs ~1.4 GB memory". Selected row has an accent-soft background.
   - Row 2, unselected: empty radio outline. "Smart & detailed", "Qwen 2.5 1.5B Instruct", "Richer explanations for study notes, scam checks and long checklists.", meta "1.04 GB download · needs ~1.9 GB memory".
5. Privacy row, its own inset group, 32pt above: Activity icon (pulse line), "Share anonymous speed numbers" 17pt, beneath it "Off by default. Never includes your chats." 13pt muted, iOS switch in the off state on the right.
6. Bottom action area pinned above the home indicator, page background: full-width 52pt accent-green button with on-accent Download icon (arrow into tray) and label "Download Llama 3.2 1B · 770 MB". Below it a ghost text button in accent green: "Browse all models". Below that, a 13pt muted line with a 14pt ShieldCheck icon: "Every download is signature-checked before use."
```

**Polish prompts**

```
Show the downloading state: inside the selected row, replace the meta line with a 4pt accent-green progress bar at 42% and the mono text "323 of 770 MB · about 1 min". The bottom button becomes a secondary outline button "Cancel download". Keep everything else.
```

```
Show the no-connection state: replace the recommended list with a centered block — 32pt muted WifiOff icon, "Connect once to get started" in 22pt semibold, "Vedok needs internet only to download a model. After that it runs fully offline." in 15pt muted, and an outline button with RefreshCw "Try again".
```

```
Increase the space between the title block and the "Recommended for this phone" label to 40pt, and make the two radio rows 8pt taller. Change nothing else.
```

---

### Screen 3: Library (Models & Life Packs)

```
Mobile app UI (iOS style) — Library screen of Vedok, where offline AI models and knowledge packs are managed.

Screen goal: See which model is active, which models fit this phone, and download or remove models in one glance.

Layout and hierarchy, top to bottom:
1. Large-title header: "Library" in 30pt semibold ink, left-aligned. Top-right: two plain 24pt icon buttons with no boxes — RefreshCw (circular arrows, "Check for updates") and HardDrive (hard disk, "Storage").
2. Segmented control, full width, 36pt, sunken track, surface selected segment: "Models" (selected) | "Life Packs".
3. Fact line, 13pt muted: MemoryStick icon + "5.5 GB memory · 41.2 GB free on this phone".
4. Section label "On this phone" (13pt semibold muted). Inset grouped list, surface, 12pt radius, hairline dividers, 64pt rows, each with a 20pt Cpu icon (chip) on the left:
   - "Qwen 2.5 1.5B Instruct" 17pt semibold; meta in 13pt mono muted "Q4_K_M · 1.04 GB · ~1.9 GB memory"; on the right an accent-soft pill badge with a Check icon: "In use".
   - "Llama 3.2 1B Instruct"; meta "Q4_K_M · 770 MB · ~1.4 GB memory"; on the right a small outline pill button "Use" and a 20pt muted Trash2 icon button.
5. Section label "Available", 32pt above. Same list style:
   - "Gemma 3 1B IT"; meta "778 MB · ~1.5 GB memory"; status line 13pt in accent green with CircleCheck: "Fits well"; right: 24pt accent Download icon button.
   - "Qwen 2.5 3B Instruct"; meta "1.96 GB · ~3.2 GB memory"; status in warning amber with Gauge icon (speedometer): "May slow your phone"; right: Download icon.
   - "Phi-3.5 Mini Instruct"; meta "2.23 GB · ~3.6 GB memory"; status in danger red with TriangleAlert: "Too large for this phone"; right: disabled Download icon at 30% opacity; whole row text muted.
6. Group footer, 13pt muted, ShieldCheck icon: "Every download is signature-checked and verified before Vedok uses it."
7. Bottom tab bar: Chat, Library (active, accent green), Settings.
```

**Polish prompts**

```
Switch the segmented control to "Life Packs" and show the packs list instead: HeartPulse "First Aid & Emergency" — "CPR, bleeding, burns, choking and triage basics." — "17.6 MB" — badge "Installed"; Sigma "Student Formulas" — "Algebra, calculus, physics, chemistry and statistics." — "11.7 MB" — Download icon; Wrench "Offline Basics" — "Water purification, home repair and travel phrasebooks." — "9.0 MB" — Download icon.
```

```
Show the "Gemma 3 1B IT" row mid-download: replace its status line with mono text "412 of 778 MB" and a 2pt accent-green progress line along the bottom edge of the row; swap the Download icon for a 20pt Square (stop) icon.
```

```
Show a bottom sheet over this screen: handle, title "Remove Llama 3.2 1B?" in 22pt semibold, body "Frees 770 MB. You can download it again anytime." in 15pt muted, then two equal buttons side by side — outline "Cancel" and filled danger-red "Remove" with a Trash2 icon. Dim the screen behind with a 40% warm scrim.
```

---

### Screen 4: Profile switcher (bottom sheet)

```
Mobile app UI (iOS style) — Profile switcher bottom sheet in Vedok, an offline AI assistant for the whole family.

Screen goal: Switch who is using the app in one tap, and understand what each profile changes.

Layout and hierarchy, top to bottom:
1. Background: the Vedok chat screen, dimmed by a 40% warm scrim.
2. Bottom sheet, elevated, 20pt top corners, hairline top edge, no shadow. 36×4pt grab handle centered. Header row: "Who's using Vedok?" in 22pt semibold ink, with a plain 24pt X close icon on the right (44pt tap area). Under the title, 15pt muted: "Each profile has its own text size, tone and chat history."
3. Inset list of three 76pt rows, hairline dividers, 20pt padding, each with a 40pt circle on the left (sunken fill, 20pt outline icon centered):
   - User icon — "Standard" 17pt semibold — "Everyday answers, notes and summaries." 15pt muted — on the right a 20pt accent-green Check. This row is active: accent-soft row background.
   - Glasses icon — "Elder Mode" — "Larger text, high contrast, and a scam checker for SMS and WhatsApp." — on the right a small "Aa" sample set at 22pt ink to preview the larger text.
   - Backpack icon — "Kid Mode" — "A tutor that guides with hints, not answers." — on the right a 20pt muted LockKeyhole icon (padlock with keyhole).
4. Footer, 13pt muted, centered, 24pt above the home indicator: "Leaving Kid Mode needs the parent PIN."
```

**Polish prompts**

```
Replace the sheet content with the parent PIN step: LockKeyhole icon 32pt, title "Enter parent PIN", subtitle "to leave Kid Mode". Show 4 dots (2 filled ink, 2 hollow). Below, a 3×4 numeric keypad with 64pt keys in sunken fill, 12pt radius, 22pt IBM Plex Sans digits, and a Delete (backspace) icon key bottom-right. Footnote "3 tries left" in 13pt muted.
```

```
Show the PIN lockout state: dots replaced by the line "Too many tries. Try again in 4:59" in 15pt danger red with mono digits, and the keypad at 35% opacity and disabled. Change nothing else.
```

```
Remove the circle backgrounds behind the three profile icons; show the icons bare at 24pt aligned to the 20pt gutter.
```

---

### Screen 5: Settings

```
Mobile app UI (iOS style) — Settings screen of Vedok, a private offline AI assistant.

Screen goal: Adjust appearance, family safety and privacy quickly, with every option readable at a glance and nothing dangerous one tap away.

Layout and hierarchy, top to bottom:
1. Large-title header "Settings" in 30pt semibold ink. No other header actions.
2. Inset grouped lists (surface, 12pt radius, hairline dividers, 52pt rows, 20pt-inset icons at 20pt, ChevronRight on push rows), 32pt between groups, each with a 13pt semibold muted section label:
   - "Appearance": row SunMoon icon "Theme", and under it a full-width segmented control "System | Light | Dark" with "System" selected (surface segment on sunken track).
   - "Family": Users icon "Profiles" — value "Standard" in muted — ChevronRight. KeyRound icon "Parent PIN" — value "On" — ChevronRight.
   - "Privacy": Activity icon "Share anonymous speed numbers" with iOS switch off. Lock icon "Cloud backup" — value "Off for Vedok files". Group footer 13pt muted: "Speed reports include only the model name, memory size and speed — never your chats."
   - "Storage": HardDrive icon "Storage & integrity" — value "1.83 GB" in mono — ChevronRight.
   - Last group, alone: Trash2 icon and label "Clear chat history" both in danger red, no fill, no button shape.
3. Footer, centered, 44pt tall tap area, 13pt muted: "Vedok 1.0.0 · Runs fully offline".
4. Bottom tab bar: Chat, Library, Settings (active, accent green).
```

**Polish prompts**

```
Show the backup warning state: in the Privacy group, the "Cloud backup" value becomes "Needs attention" in warning amber with a 16pt TriangleAlert icon, and the group footer adds "Some Vedok files could not be excluded from iCloud backup. Reinstall the app to fix this."
```

```
Show the Elder Mode version: replace the Theme segmented control with a single muted line "Elder Mode uses its own high-contrast theme." and apply pure white background, black text, accent #004D36, 1.35× text and 56pt rows.
```

```
Make section labels 13pt and add 8pt more space above each group label; keep row heights and everything else the same.
```

---

### Screen 6: Storage & Integrity

```
Mobile app UI (iOS style) — Storage screen of Vedok, an offline AI assistant, pushed from Library.

Screen goal: See how much space Vedok uses, confirm every downloaded file is intact, and free space safely.

Layout and hierarchy, top to bottom:
1. Standard iOS navigation bar: ChevronLeft "Library" back button in accent green on the left, centered title "Storage" 17pt semibold. Page background, hairline below on scroll.
2. Usage summary, no card, 20pt gutters: "1.83 GB" in 30pt semibold IBM Plex Mono, "used by Vedok" in 15pt muted beside it. Below, a single 8pt rounded horizontal bar: accent green segment for models, a lighter accent-soft segment for packs, the rest sunken for free space. Legend line in 13pt mono muted: "Models 1.81 GB · Packs 17.6 MB · Free 41.2 GB".
3. Section label "Files" (13pt semibold muted). Inset grouped list, surface, 60pt rows, hairline dividers. Every row ends with a 20pt muted Trash2 icon button (44pt tap area, no box), the same remove control as the Library screen:
   - Cpu icon — "Qwen 2.5 1.5B Instruct" — mono meta "1.04 GB · In use" — right: CircleCheck accent green + "Verified" 13pt, then Trash2.
   - Cpu icon — "Llama 3.2 1B Instruct" — "770 MB" — right: CircleDashed muted + "Not checked", then Trash2.
   - HeartPulse icon — "First Aid & Emergency" — "17.6 MB · Life Pack" — right: CircleCheck + "Verified", then Trash2.
4. Section label "Maintenance". Inset grouped list:
   - ShieldCheck icon — "Check all files" 17pt accent green — subtitle "Confirms each file still matches its signed fingerprint." 13pt muted.
   - Eraser icon — "Clean up unfinished downloads" — value "2 files · 312 MB" in mono muted.
5. Group footer 13pt muted: "Removing a file frees space. You can download it again from Library."
```

**Polish prompts**

```
Show the remove confirmation after tapping Trash2 on the "Llama 3.2 1B Instruct" row: a bottom sheet with a handle, title "Remove Llama 3.2 1B Instruct?" in 22pt semibold, body "Frees 770 MB. You can download it again from Library." in 15pt muted, then two equal buttons side by side — outline "Cancel" and filled danger red "Remove" with a Trash2 icon. Dim the screen behind with a 40% warm scrim.
```

```
Show a failed check on the Llama row: right side becomes TriangleAlert in danger red + "Doesn't match", and under the meta add an accent-green text button "Download again".
```

```
Show "Check all files" in progress: replace its subtitle with "Checking 2 of 3…" in mono and a 2pt accent-green progress line at 66% along the row's bottom edge.
```

---

### Screen 7: Emergency quick card (bottom sheet)

```
Mobile app UI (iOS style) — Emergency quick card bottom sheet in Vedok, shown while the offline First Aid & Emergency pack is active.

Screen goal: Reach emergency services in one tap and understand that the First Aid answers are information only.

Layout and hierarchy, top to bottom:
1. Background: the Vedok chat screen dimmed by a 40% warm scrim.
2. Bottom sheet, elevated, 20pt top corners, grab handle. Header: "Emergency quick card" in 22pt semibold ink, plain X close icon on the right.
3. Notice, no box and no border: 20pt TriangleAlert icon in warning amber, then 15pt ink text: "The First Aid pack is for information only. It is not medical advice and can't replace professional care. In a life-threatening emergency, call for help first."
4. Call actions, 12pt apart:
   - Full-width 64pt filled danger red button, 12pt radius: on-accent Phone icon (handset) on the left, "Call 112" in 17pt semibold on-accent, and under it "International · EU · India" in 13pt on-accent at 85% opacity.
   - Full-width 64pt outline button, 1px control border: ink Phone icon, "Call 911", "US · Canada" in 13pt muted.
5. Section label "While you wait" (13pt semibold muted), then a plain numbered list in 16pt ink, 12pt between items: "1. Check they are breathing." "2. Press firmly on any bleeding with a clean cloth." "3. Keep them warm and still." "4. Don't give food or drink."
6. Footer, 13pt muted: HeartPulse icon + "From First Aid & Emergency · works offline".
```

**Polish prompts**

```
Show the first-time version: the sheet cannot be dismissed (no X, no handle), the "While you wait" list is removed, and a full-width 52pt accent-green button "I understand — information only" is pinned at the bottom.
```

```
Make the two call buttons 72pt tall and set "112" and "911" in 22pt IBM Plex Mono semibold; change nothing else.
```

```
Render this same sheet in dark mode: sheet #242421, text #EDEBE5, muted #A19D93, warning #E3A651, danger button #F0857C with #1A1A18 text, scrim black at 60%.
```

---

## 6. Handoff notes for implementation (later)

- Token changes map one-to-one onto [colors.js](../mobile/src/theme/colors.js) keys (see the "Replaces" column in §3.3). Retire `accent` / `accentSoft` (orange). `citationBg`, `codeBackground` and `codeHeaderBg` should derive from Sunken.
- Fonts need `expo-font` with IBM Plex Sans 400/600 and IBM Plex Mono 400 bundled (stays offline).
- Add `ICON = { sm: 16, md: 20, lg: 24, xl: 32, stroke: 1.75 }` to [metrics.js](../mobile/src/theme/metrics.js) and an `<Icon>` wrapper so `strokeWidth` is never left unset.
- Navigation needs an `app/(tabs)/_layout.js` group. The Kid Mode PIN gating currently in `handleProtectedNav` moves to a `tabPress` listener.
- Replace per-screen card stacks with one shared `GroupedList` / `ListRow` component; this removes most of the duplicated `card`, `cardMeta` and `actions` styles.
- **Motion (§3.8):**
  - Put the tokens in a new `theme/motion.js` and expose them through `useTheme()`. Apply Elder Mode's 1.25× speed and fade-only rule there, once.
  - `react-native-reanimated` 4.5, `react-native-gesture-handler` and `react-native-worklets` are already in `package.json`. Use Reanimated's `ReduceMotion.System` on each animation, or the existing [useReduceMotion](../mobile/src/hooks/useReduceMotion.js) hook.
  - Sheets (T3): either use `react-native-screens` form sheets in the router (`presentation: 'formSheet'` with `sheetAllowedDetents`), or rebuild [AppSheet.js](../mobile/src/components/AppSheet.js) on Reanimated and Gesture Handler. Today it uses the system's `Modal` slide, which has no drag-to-dismiss.
  - List changes (A12): use Reanimated layout transitions (`LinearTransition`, `FadeOut`) on Library and Storage rows. They're plain lists, so FlashList recycling doesn't apply there.
  - [PinModal.js](../mobile/src/components/PinModal.js) always fades, even with Reduce Motion on. Move it into the sheet pattern and add the A16 shake.
  - Chat list (A5): add an entering animation only to the newest message. Animating every row conflicts with how FlashList recycles rows.
