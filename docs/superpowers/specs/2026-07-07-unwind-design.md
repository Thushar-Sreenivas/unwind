# Unwind — Design Spec

**Date:** 2026-07-07
**Base:** breaktimer-app fork (Electron + React 19 + TypeScript, main-process state machine in `app/main/lib/breaks.ts`)
**Decision:** Approach A — evolve in place. Keep the main-process architecture (tick/state machine, tray, windows, IPC); add pause/busy modules; rebuild all visuals.

## Product

Unwind is a focused, macOS-only 20-20-20 eye-break utility. Every 20 minutes of work it offers a 20-second break behind a full-screen ambient takeover. It is calm, not naggy: it pauses itself during meetings and fullscreen sessions, resets itself when you step away, fails quiet, and never spams notifications.

Scope is opinionated: the generic BreakTimer settings surface (working hours, notification mode, custom messages/colors, backdrop opacity) is removed. Windows/Linux support is dropped.

## Visual identity

- **Mood:** dusk — warm, hazy, unhurried. Not clinical.
- **Palette:** deep plum ink anchor (`#1c1022` family); ambient gradients drifting through burnt amber → rose → soft violet (`#e08d5a → #d96a8f → #7b5ea7`); apricot accent for interactive elements. Everything slightly desaturated, like light through a curtain.
- **Type:** headings `ui-rounded` (SF Pro Rounded, native); body + numerals Inter (already bundled) with tabular figures for countdowns. Wide letter-spacing on small labels.
- **Shape/motion:** 16–24px radii, pill buttons, translucent layers. Slow breathing motion (4–6s ease cycles). Nothing snappy.

## Break takeover (full-screen, all displays)

- Top center: small translucent chip showing the actual clock time.
- Center: rotating gentle headline, one per break, from a small pool (e.g. "Let your eyes wander", "Find the farthest thing you can see", "Unclench. Look up.") with a one-line sub-instruction; thin hairline; large `00:20` tabular countdown that breathes (scale 1.00→1.02).
- Bottom center: two quiet pill buttons — **Skip break** and **Lock screen** — low-contrast until hover.
- Background per settings:
  - **Gradient (default):** slowly drifting animated mesh of the dusk palette, CSS-animated, random seed per break.
  - **Blur:** Electron native vibrancy (`under-window`/`hud` material) frosting the real desktop, warm tint. No screen-recording permission.
  - **Solid:** deep plum ink.
- Enter: 600ms fade + scale from 98%. Exit: gentle fade. Break-end chime per sound setting.
- Lock screen action: locks the Mac (session lock), counts the break as completed.

## Pre-break widget

Ten seconds before a break, a frameless always-on-top widget fades in at the **top-right** of the display containing the cursor (single display only):

- Left: circular apricot countdown ring draining over 10s.
- Right: bold `0:10` countdown + one rotating soft line ("Almost time. Your eyes will thank you.").
- Buttons: **Begin now** (filled) and ghost chips **+1m / +5m / +15m**.
- **Snooze rules:** max 3 consecutive snoozes per cycle. Each snooze hides the widget; it re-offers when the snooze elapses. After the 3rd, chips are disabled with caption "Snoozes used — break starts soon". Remaining snoozes shown as three tiny dots that dim as consumed. Completing or skipping a break resets the counter.
- If untouched, the break begins when the ring drains. When the widget appears, the selected break sound plays once at reduced volume (~50% of the configured volume) as the pre-break cue; sound "None" disables it. No repeats.
- Replaces macOS notifications entirely; no dock icon, no bounce.

## Timer semantics

Work timer = 20:00 countdown. Three interruption classes:

1. **Idle reset** (existing, tuned): idle/locked ≥ 5 min → in-progress _work_ timer resets; fresh 20:00 on return. A break already on screen always runs to completion. No idle notification — silent. Threshold fixed at 5 min (no UI field).
2. **Busy pause** (new): while any enabled busy signal is active, the work countdown freezes (implemented by shifting `breakTime` forward each tick, same technique the code uses for sleep gaps). On signal clear, ~30s grace before resuming so a break doesn't slam in after hanging up. If busy starts during the 10s widget, the widget dismisses and the break defers until clear, then re-offers. Tray shows paused state ("Paused — in a meeting", dimmed icon).
3. **Manual (tray):** Pause for 1h / until tomorrow / indefinitely; Start break now; Settings.

Precedence: break-in-progress finishes → busy pause beats scheduling → idle reset applies only to work time. Snooze timers keep counting during busy states.

## Busy detection — `unwind-sentinel`

Small Swift CLI (~150 lines, checked-in source, compiled by `swiftc` via npm build script; no Xcode project). Spawned once by the main process as a long-lived child; prints one JSON line every 2s:

```json
{ "micActive": true, "fullscreenApp": "com.apple.TV", "displayCaptured": false }
```

- **Mic/meeting:** CoreAudio `kAudioDevicePropertyDeviceIsRunningSomewhere` over input devices. Catches Zoom/Teams/Webex/Meet-in-browser without allowlists; no mic permission (flag only, no audio read).
- **Fullscreen:** `CGWindowListCopyWindowInfo` — non-Unwind window covering an entire display; plus `CGDisplayIsCaptured` for display-capturing games.
- **Recording/presenting:** `CGSSessionScreenIsShared` + capture-shield-level window checks. Best-effort; documented as the weakest signal.

Main-process wrapper `app/main/lib/busy.ts`: parses lines, debounces (signal must be continuously clear for the 30s grace), exposes `getBusyState()`, restarts a dead child, treats helper-missing as never-busy. Sentinel supports `--once` for manual testing.

Settings: three independent toggles (calls / fullscreen / presenting), all default on.

## Settings window

Single compact window (~640×520), no tabs, sections top-to-bottom:

- **Rhythm:** work interval (default 20 min) and break length (default 20 s) steppers, visually de-emphasized. Start-at-login toggle.
- **Stay out of the way:** three busy-pause toggles + idle-reset toggle.
- **Scene:** background picker as three live mini-previews (Gradient / Blur / Solid) using actual break styling.
- **Sound:** three mood-named break sounds — **Chime**, **Tide**, **Wood** — plus None; volume slider; preview on select. Curated from existing sound set where quality allows, replaced where not.
- **When a break starts:** one text field + segmented "Shortcut | Shell" toggle. Shortcut mode runs `shortcuts run "<name>"`; shell mode runs via user shell. Fire-and-forget in main process, 10s kill timeout, output logged, never blocks the break.
- Footer: "Unwind v1.0" + repo link.

**Migration:** removed settings (working hours, custom messages, notification mode, colors, backdrop) pruned from schema with a one-time migration to new defaults.

## Rebrand & cleanup

- Name/bundle id → Unwind in `package.json`, electron-builder config, tray tooltip/menu, window titles, welcome modal.
- New menubar-template tray icon: minimal monochrome soft closed-eye arc. Dock icon hidden (`app.dock.hide()`).
- Remove: Windows/Linux packaging targets and platform conditionals, notification-mode code path, working-hours UI, unused sounds.
- Keep: dev workflow (`npm run dev`, webpack + vite) untouched.

## Error handling posture

Every integration fails quiet and open: sentinel missing/crashed → never busy; hook failure → log only; missing sound → silent break. The app never blocks a break or nags because a helper misbehaved.

## Testing & verification

- **Unit tests** (existing `npm test` wiring): snooze-lock counting, pause/resume time-shift math, busy debounce/grace, settings migration.
- **Sentinel manual test:** `unwind-sentinel --once` → join a Meet → `micActive: true`.
- **Manual checklist:** full cycle at 1-min interval; snooze to lock; mic pause via real Meet tab; fullscreen YouTube pause; idle reset; hook firing; all three scenes on multi-display.
- `npm run format && npm run lint && npm run typecheck` after each phase.
