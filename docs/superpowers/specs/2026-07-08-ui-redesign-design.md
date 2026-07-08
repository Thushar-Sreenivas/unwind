# Unwind UI Redesign — Design Spec

**Date**: 2026-07-08
**Goal**: Redesign all UI surfaces to a cozy, calm, premium aesthetic with smooth micro-animations, surpassing LookAway (lookaway.com). Add missing LookAway-class features: cursor-following countdown and posture/blink reminder pills.

## Context

Unwind is a macOS-only Electron menu bar break timer (React 19, Vite, Tailwind v4, framer-motion v12, Radix/shadcn primitives). Current UI works but is unpolished: break screen has basic gradient blobs and a single breathe animation, settings are hand-rolled and plain, and two disjoint color systems coexist (dead shadcn oklch tokens vs the `--unwind-*` brand palette).

Research inputs: audit of current renderer, LookAway 2.2 teardown (break overlay, notification pill, cursor countdown, posture/blink cards, Liquid Glass materials), and animation tech evaluation.

## New dependencies

- `@number-flow/react` — rolling odometer digits for all countdowns (~5 KB gzip, reduced-motion aware)
- `whatamesh` — Stripe-style WebGL mesh gradient for the optional "Fluid" scene quality (43 KB, vanilla WebGL)
- Bump `framer-motion` to ^12.42

Nothing else. No react-three-fiber, no shadergradient (GPU cost / bundle size not justified).

## 1. Visual system (foundation)

**Palette**: `--unwind-*` tokens (ink #1c1022, apricot, amber, rose, violet) become the single source of truth. Delete the dead shadcn light/oklch token set; remap `ui/` primitives onto unwind tokens so every surface shares one dark-glass language.

**Themes** — 4 curated, each defined as 4–5 gradient stops + drift speed in `renderer/lib/themes.ts`:

| Theme | Palette | Notes |
|---|---|---|
| Aurora Dusk | violet / indigo / rose | default, current brand |
| Warm Sunset | apricot / amber / magenta | LookAway-adjacent warmth |
| Deep Ocean | teal / indigo / slate blue | |
| Forest Mist | sage / moss / cream | |

**Scene rendering tiers**:
- *Gradient* (default): upgraded CSS blob engine — 5 large blurred radial-gradient blobs animated with transform-only keyframes (GPU-composited, no repaints)
- *Fluid*: whatamesh WebGL mesh, themed stops, devicePixelRatio capped at 1, paused on `visibilitychange`/window hidden
- *Blur*: macOS vibrancy (unchanged)
- *Solid*: flat ink

**Typography**: bundle a rounded display font (Nunito woff2 or equivalent) so `.font-rounded` renders consistently; Inter remains for body/settings. Tabular numerals for all timers.

**Motion tokens** (`renderer/lib/motion.ts`): one shared spring `{ type: "spring", stiffness: 260, damping: 26 }` + slow-fade preset (0.6 s ease). Every surface imports these. `prefers-reduced-motion` respected globally (number-flow handles it natively; framer variants degrade to fades).

## 2. Break overlay

**Layout** (fullscreen takeover, one per display, unchanged windowing):
- Top center: clock glyph + wall time chip, 70% white; updates on minute boundary with crossfade
- Center stack: rounded-font headline (existing randomized copy), lighter sub-line, hairline divider, large countdown
- Bottom: glass pills "≫ Skip break" and "Lock screen"; below, keycap caption "Press `Esc` twice to skip" and "N snoozes available"

**Countdown**: `NumberFlowGroup` MM:SS with `trend={-1}` — digits roll downward. A subtle breathing glow behind the number on a 4 s ease cycle replaces the current scale pulse.

**Entrance choreography**: aurora background fades in (0.8 s) → content staggers top-to-bottom (80 ms stagger, shared spring, y+8→0 + fade). Exit reverses; background fades last. Final 5 seconds: countdown gently brightens; soft chime plays via existing sound system.

**Micro-interactions**:
- Pills: hover = background lightens + 1 px lift; press = scale 0.97 spring; apricot focus ring
- Double-Esc skip: first Esc shows a small toast "Press Esc again to skip"; second Esc within ~2 s skips
- Multi-display sync unchanged

## 3. Pre-break widget + cursor countdown

**Widget** (replaces current 360×140 card):
- Dark glass HUD: `rgba(20,12,28,0.75)` + vibrancy `hud` + hairline white/10 border, rounded-2xl
- Row 1: circular gradient clock badge (theme gradient, animated tick hand) + rolling countdown (number-flow) + copy line
- Row 2: "Start this break now" primary glass pill + snooze chips `+1m +5m +15m`; chips dim when snoozes exhausted
- Entrance: slides down from top edge with spring + fade; exit slides up. Hover pauses auto-hide
- Snooze chip press: chip morphs into checkmark, then card slides away (AnimatePresence)

**Cursor countdown** (new surface):
- Tiny frameless transparent always-on-top window (~180×36), `setIgnoreMouseEvents(true, { forward: true })`, never focusable, `alwaysOnTop: "screen-saver"`
- Content: leaf glyph badge + "Starting break in N" glass pill; N rolls via number-flow
- Follow mechanics: main process polls `screen.getCursorScreenPoint()` at 10 Hz and moves the window (offset +24/+24 from cursor); inside the window the pill lerps to center via CSS transform for smoothness — no 60 Hz window moves
- Appears only for the final N seconds before a break (default 10 s, configurable), fades in/out
- Settings: enabled on/off + lead seconds

## 4. Posture/blink reminder pills + tray

**Reminder pills** (new surface):
- Small rounded-square floating card (~120×120), theme-gradient background, white circular icon badge: up-arrow (posture) / closed-eyes face (blink); caption "Sit up straight" / "Blink slowly"
- Springs in with slight overshoot at a configurable corner; icon runs one gentle animation loop (arrow rises / eyes blink twice); auto-dismisses after ~6 s with fade
- Window: one shared frameless transparent window per reminder event, `showInactive`, non-focusable, click-through except a small dismiss affordance on hover

**Scheduling** (`main/lib/reminders.ts`):
- Posture every 10 min, blink every 5 min (independent toggles + intervals)
- Suppressed during breaks, pauses, and Smart Pause conditions (reuses existing call/fullscreen detection)
- Optional soft sound per reminder

**Tray** (native menu retained; no custom panel in v1):
- Countdown in tray title (e.g. "12m"), status glyphs, snooze submenu (+5m/+15m), posture/blink quick toggles
- Icon variants: normal / paused / break-imminent

## 5. Settings window

Full redesign, 760×560 framed window:
- Left sidebar nav: Breaks / Appearance / Reminders / Sounds / Advanced — icon + label, apricot active indicator sliding between items via `layoutId`
- Section switch animates cross-fade + slide (AnimatePresence)
- **Appearance**: theme picker with 4 live animated gradient previews (mini Scene components) + scene-mode selector (Gradient/Fluid/Blur/Solid)
- **Reminders**: posture/blink toggles, interval steppers, position picker
- Controls: restyled shadcn/Radix primitives on unwind tokens — animated switch thumb (spring), sliders with value bubble, steppers with press feedback

**Settings schema additions** (electron-store, `types/settings.ts`):
- `theme: "aurora-dusk" | "warm-sunset" | "deep-ocean" | "forest-mist"`
- `cursorCountdown: { enabled: boolean; leadSeconds: number }`
- `postureReminder: { enabled: boolean; intervalMinutes: number; position: Corner }`
- `blinkReminder: { enabled: boolean; intervalMinutes: number; position: Corner }`

## Architecture

**New renderer files**: `components/cursor-countdown.tsx`, `components/reminder.tsx`, `components/break/scenes/blobs.tsx`, `components/break/scenes/mesh.tsx`, `lib/motion.ts`, `lib/themes.ts`
**New main files**: `lib/reminders.ts`; new window creators in `lib/windows.ts`
**IPC/types**: extend window types in `types/ipc.ts` (CURSOR_COUNTDOWN, REMINDER); new settings keys above
**Sounds**: Howler host unchanged; add 2 soft chime assets (break-end, reminder)

## Implementation phases (each ships independently)

1. **Foundation** — token unification, themes, motion tokens, rounded font, blob engine, whatamesh scene, deps
2. **Break overlay** — layout, number-flow countdown, choreography, double-Esc, micro-interactions
3. **Widget + cursor countdown** — widget redesign, new cursor window + follow mechanics
4. **Reminders + tray** — reminder windows, scheduler, tray polish
5. **Settings** — sidebar redesign, theme picker, reminder settings

## Testing & verification

- `npm run format && npm run lint && npm run typecheck` after each phase
- Vitest unit tests for reminder scheduler logic (intervals, suppression rules)
- Manual verification per phase via `npm run dev`: multi-display breaks, reduced-motion mode, GPU/energy sanity for Fluid scene, cursor-follow smoothness, screen-share suppression

## Out of scope (v1)

- Custom menu-bar panel (Quick Look-style) — native menu retained
- Skip-difficulty tiers (Casual/Balanced/Hardcore)
- Stats dashboard / Screen Score, planned breaks, iPhone sync
- Webcam-based posture/blink detection (timed reminders only)
