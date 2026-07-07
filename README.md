# Unwind

Twenty seconds of far away, every twenty minutes.

Unwind is a macOS menu bar app that enforces the 20-20-20 rule: every 20
minutes, take a 20-second break and look at something roughly 20 feet away.
It lives quietly in the tray, counts down to your next break, and takes over
the screen briefly when it's time to look away.

Unwind is a fork of [BreakTimer](https://github.com/tom-james-watson/breaktimer-app),
narrowed to macOS only and rebuilt around the 20-20-20 rhythm — shorter,
more frequent breaks, a pre-break widget with snooze, and automatic pausing
while you're on a video call or watching something fullscreen.

## Features

- Configurable work/break rhythm (defaults to 20 minutes / 20 seconds)
- A pre-break widget that gives you a heads-up and a limited number of snoozes
- Automatically pauses breaks while you're on a call (Meet, etc.) or in a
  fullscreen video, and resumes shortly after
- Resets your countdown after you've been idle, so breaks don't pile up while
  you're away
- Several break scenes (including a frosted "Blur" style) across all displays
- Settings persist across restarts, with automatic migration from old
  BreakTimer configs

## Development

```bash
npm install
npm run dev                    # start with hot reload
npm test                       # run tests
npm run format && npm run lint && npm run typecheck
npm run build                  # build main + renderer
npm run package                # produce release/Unwind.dmg
```

### The sentinel

Unwind's call/fullscreen detection is powered by a small native helper,
`unwind-sentinel`, compiled from Swift (`native/sentinel/main.swift`). It
polls for microphone use, fullscreen apps, and screen capture so the app can
tell when you're on a call or watching something fullscreen and pause breaks
accordingly. It's compiled automatically as part of `npm run build` / `npm run dev`
via `scripts/build-sentinel.js`; if `swiftc` isn't available, the build
quietly skips it and the app runs without busy detection rather than failing.

## License

GPL-3.0-or-later. Forked from
[BreakTimer](https://github.com/tom-james-watson/breaktimer-app)
(GPL-3.0-or-later).
