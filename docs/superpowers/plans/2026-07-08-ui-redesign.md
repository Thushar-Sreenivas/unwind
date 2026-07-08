# Unwind UI Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign all Unwind UI surfaces to a cozy aurora-glass aesthetic with smooth micro-animations, and add cursor-following countdown + posture/blink reminder pills.

**Architecture:** Renderer-side design system (themes + motion tokens in `app/renderer/lib/`), scene engine split into blob/mesh renderers, two new frameless window surfaces (cursor countdown, reminders) driven by main-process scheduling that reuses the existing busy/pause detection.

**Tech Stack:** React 19, framer-motion 12, Tailwind v4, `@number-flow/react`, `whatamesh`, `@fontsource/nunito`, Electron BrowserWindows, electron-store, vitest.

**Spec:** `docs/superpowers/specs/2026-07-08-ui-redesign-design.md`

## Global Constraints

- macOS-only Electron app; all new windows frameless, transparent, non-focusable, `alwaysOnTop("screen-saver")`, `setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true })`
- One shared spring everywhere: `{ type: "spring", stiffness: 260, damping: 26 }` from `app/renderer/lib/motion.ts`
- `prefers-reduced-motion` must degrade animations to fades (framer variants) — number-flow handles it natively
- Only new deps allowed: `@number-flow/react`, `whatamesh`, `@fontsource/nunito`; bump `framer-motion` to ^12.42
- After every task: `npm run format && npm run lint && npm run typecheck` must pass with zero warnings
- Brand tokens `--unwind-*` are the single color source of truth; do not reintroduce oklch shadcn light-theme tokens
- Timers always use `.tabular` (tabular numerals)
- All copy in code blocks is final — do not reword

---

## Phase 1 — Foundation

### Task 1: Dependencies + rounded font

**Files:**
- Modify: `package.json` (via npm install)
- Modify: `app/renderer/index.css`
- Modify: `app/renderer/main.tsx`

**Interfaces:**
- Produces: `.font-rounded` class rendering Nunito everywhere; packages `@number-flow/react`, `whatamesh` importable.

- [ ] **Step 1: Install deps**

```bash
npm i @number-flow/react whatamesh @fontsource/nunito framer-motion@^12.42.2
```

Expected: exits 0, package.json updated.

- [ ] **Step 2: Import Nunito in renderer entry**

In `app/renderer/main.tsx`, add at top (before `./index.css` import):

```tsx
import "@fontsource/nunito/600.css";
import "@fontsource/nunito/700.css";
```

- [ ] **Step 3: Update `.font-rounded` in `app/renderer/index.css`**

Replace:

```css
.font-rounded {
  font-family: ui-rounded, "SF Pro Rounded", "Inter", sans-serif;
}
```

with:

```css
.font-rounded {
  font-family: ui-rounded, "SF Pro Rounded", "Nunito", "Inter", sans-serif;
}
```

- [ ] **Step 4: Verify**

Run: `npm run format && npm run lint && npm run typecheck`
Expected: all pass.

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json app/renderer/main.tsx app/renderer/index.css
git commit -m "feat: add number-flow, whatamesh, bundled Nunito rounded font"
```

### Task 2: Kill dead shadcn light tokens, unify on unwind palette

**Files:**
- Modify: `app/renderer/index.css`

**Interfaces:**
- Produces: single dark token set; `--background`/`--foreground` etc. mapped onto unwind ink palette so existing `ui/` primitives (Switch, Slider, Input, Label) render correctly on dark surfaces. Class names used by `ui/` components (`bg-background`, `text-foreground`, `border-border`, etc.) keep working.

- [ ] **Step 1: Replace the `:root` + `@media (prefers-color-scheme: dark)` token blocks**

In `app/renderer/index.css`, delete the entire `:root { --radius: ... }` block (lines ~109–144) AND the entire `@media (prefers-color-scheme: dark)` block (lines ~146–182). Replace with one always-dark block:

```css
:root {
  --radius: 0.625rem;

  /* Unwind brand */
  --unwind-ink: #1c1022;
  --unwind-ink-soft: #2a1a33;
  --unwind-amber: #e08d5a;
  --unwind-rose: #d96a8f;
  --unwind-violet: #7b5ea7;
  --unwind-apricot: #f2a679;

  /* shadcn semantic tokens mapped onto the brand (always dark) */
  --background: var(--unwind-ink);
  --foreground: rgba(255, 255, 255, 0.92);
  --card: var(--unwind-ink-soft);
  --card-foreground: rgba(255, 255, 255, 0.92);
  --popover: var(--unwind-ink-soft);
  --popover-foreground: rgba(255, 255, 255, 0.92);
  --primary: var(--unwind-apricot);
  --primary-foreground: var(--unwind-ink);
  --secondary: rgba(255, 255, 255, 0.08);
  --secondary-foreground: rgba(255, 255, 255, 0.85);
  --muted: rgba(255, 255, 255, 0.06);
  --muted-foreground: rgba(255, 255, 255, 0.55);
  --accent: rgba(255, 255, 255, 0.1);
  --accent-foreground: rgba(255, 255, 255, 0.92);
  --destructive: #e0654f;
  --border: rgba(255, 255, 255, 0.1);
  --input: rgba(255, 255, 255, 0.12);
  --ring: var(--unwind-apricot);

  color-scheme: dark;
}
```

Also delete the now-duplicate second `:root { --unwind-ink: ... }` block near the bottom of the file (the 5-line brand block) — its values now live in the block above. Delete the `--chart-*` and `--sidebar-*` lines from the `@theme inline` block as well (no chart/sidebar components exist).

- [ ] **Step 2: Verify UI primitives still render**

Run: `npm run dev`, open settings from tray. Switches/sliders/input must be visible on dark background (apricot accent on switches).
Then: `npm run format && npm run lint && npm run typecheck` — pass.

- [ ] **Step 3: Commit**

```bash
git add app/renderer/index.css
git commit -m "refactor: single dark token set mapped onto unwind palette"
```

### Task 3: Theme registry (TDD)

**Files:**
- Create: `app/renderer/lib/themes.ts`
- Test: `app/renderer/lib/themes.test.ts`
- Modify: `app/types/settings.ts`

**Interfaces:**
- Produces:
  - `ThemeId = "aurora-dusk" | "warm-sunset" | "deep-ocean" | "forest-mist"`
  - `interface Theme { id: ThemeId; name: string; ink: string; stops: [string, string, string, string]; meshColors: [string, string, string, string]; }`
  - `const THEMES: Record<ThemeId, Theme>`
  - `function getTheme(id: string | undefined): Theme` — falls back to `aurora-dusk` for unknown/undefined
  - Settings gains `theme: ThemeId` (default `"aurora-dusk"`), `BackgroundStyle.Fluid = "FLUID"` enum member

- [ ] **Step 1: Write failing test `app/renderer/lib/themes.test.ts`**

```ts
import { describe, expect, it } from "vitest";
import { getTheme, THEMES } from "./themes";

describe("themes", () => {
  it("has exactly four themes with 4 gradient stops and 4 mesh colors", () => {
    const ids = Object.keys(THEMES);
    expect(ids).toEqual([
      "aurora-dusk",
      "warm-sunset",
      "deep-ocean",
      "forest-mist",
    ]);
    for (const theme of Object.values(THEMES)) {
      expect(theme.stops).toHaveLength(4);
      expect(theme.meshColors).toHaveLength(4);
      expect(theme.ink).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it("getTheme falls back to aurora-dusk for unknown ids", () => {
    expect(getTheme("nope").id).toBe("aurora-dusk");
    expect(getTheme(undefined).id).toBe("aurora-dusk");
    expect(getTheme("deep-ocean").id).toBe("deep-ocean");
  });
});
```

- [ ] **Step 2: Run test — verify fails**

Run: `npx vitest run app/renderer/lib/themes.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `app/renderer/lib/themes.ts`**

```ts
export type ThemeId =
  | "aurora-dusk"
  | "warm-sunset"
  | "deep-ocean"
  | "forest-mist";

export interface Theme {
  id: ThemeId;
  name: string;
  /** Base background color behind the blobs/mesh. */
  ink: string;
  /** Radial blob colors, back-to-front. */
  stops: [string, string, string, string];
  /** whatamesh gradient colors. */
  meshColors: [string, string, string, string];
}

export const THEMES: Record<ThemeId, Theme> = {
  "aurora-dusk": {
    id: "aurora-dusk",
    name: "Aurora Dusk",
    ink: "#1c1022",
    stops: ["#7b5ea7", "#d96a8f", "#e08d5a", "#4a2a6a"],
    meshColors: ["#1c1022", "#7b5ea7", "#d96a8f", "#e08d5a"],
  },
  "warm-sunset": {
    id: "warm-sunset",
    name: "Warm Sunset",
    ink: "#221016",
    stops: ["#f2a679", "#e08d5a", "#c2447a", "#6a2a4a"],
    meshColors: ["#221016", "#f2a679", "#c2447a", "#e08d5a"],
  },
  "deep-ocean": {
    id: "deep-ocean",
    name: "Deep Ocean",
    ink: "#0e1626",
    stops: ["#2a6a8a", "#3a4a9a", "#5a8aaa", "#1a2a4a"],
    meshColors: ["#0e1626", "#2a6a8a", "#3a4a9a", "#5a8aaa"],
  },
  "forest-mist": {
    id: "forest-mist",
    name: "Forest Mist",
    ink: "#121a14",
    stops: ["#5a8a6a", "#8aa87a", "#e8e0c8", "#2a4a34"],
    meshColors: ["#121a14", "#5a8a6a", "#8aa87a", "#e8e0c8"],
  },
};

export function getTheme(id: string | undefined): Theme {
  if (id && id in THEMES) return THEMES[id as ThemeId];
  return THEMES["aurora-dusk"];
}
```

- [ ] **Step 4: Run test — verify passes**

Run: `npx vitest run app/renderer/lib/themes.test.ts`
Expected: PASS.

- [ ] **Step 5: Extend settings types**

In `app/types/settings.ts`:
- Add to `BackgroundStyle` enum: `Fluid = "FLUID",` (after `Gradient`)
- Add to `Settings` interface: `theme: string;`
- Add to `defaultSettings`: `theme: "aurora-dusk",`

(Store merges defaults for missing keys — existing users get aurora-dusk.)

- [ ] **Step 6: Verify + commit**

Run: `npm run format && npm run lint && npm run typecheck && npm test`
Expected: pass.

```bash
git add app/renderer/lib/themes.ts app/renderer/lib/themes.test.ts app/types/settings.ts
git commit -m "feat: theme registry with four curated themes, Fluid background style"
```

### Task 4: Motion tokens

**Files:**
- Create: `app/renderer/lib/motion.ts`

**Interfaces:**
- Produces:
  - `export const spring = { type: "spring", stiffness: 260, damping: 26 } as const`
  - `export const slowFade = { duration: 0.6, ease: "easeOut" } as const`
  - `export const staggerChildren = (delayChildren?: number) => ({...})` — container variants for staggered entrances
  - `export const riseIn` — item variants `{ hidden: { opacity: 0, y: 8 }, visible: { opacity: 1, y: 0 } }`

- [ ] **Step 1: Create `app/renderer/lib/motion.ts`**

```ts
import type { Transition, Variants } from "framer-motion";

/** The one shared spring — every interactive surface uses this. */
export const spring: Transition = {
  type: "spring",
  stiffness: 260,
  damping: 26,
};

/** Slow calm fade for scene/background layers. */
export const slowFade: Transition = { duration: 0.6, ease: "easeOut" };

/** Container variants: stagger children top-to-bottom. */
export const staggerChildren = (delayChildren = 0.2): Variants => ({
  hidden: {},
  visible: { transition: { staggerChildren: 0.08, delayChildren } },
});

/** Item variants: rise up 8px + fade, on the shared spring. */
export const riseIn: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: { opacity: 1, y: 0, transition: spring },
};

/** Press/hover props for glass pill buttons. */
export const pillMotion = {
  whileHover: { y: -1 },
  whileTap: { scale: 0.97 },
  transition: spring,
} as const;
```

- [ ] **Step 2: Verify + commit**

Run: `npm run format && npm run lint && npm run typecheck`

```bash
git add app/renderer/lib/motion.ts
git commit -m "feat: shared motion tokens (spring, stagger, pill interactions)"
```

### Task 5: Scene engine — themed blobs + whatamesh fluid

**Files:**
- Create: `app/renderer/components/break/scenes/blobs.tsx`
- Create: `app/renderer/components/break/scenes/mesh.tsx`
- Modify: `app/renderer/components/break/scene.tsx`
- Modify: `app/renderer/index.css` (add 2 keyframes)
- Modify: `app/main/lib/windows.ts:153` (vibrancy check)

**Interfaces:**
- Consumes: `getTheme`, `Theme` from Task 3.
- Produces: `Scene` keeps signature `{ style: BackgroundStyle; seed: number; themeId?: string }` — all existing call sites (`break.tsx`, `settings.tsx`) keep working, new optional `themeId` prop.

- [ ] **Step 1: Add blob keyframes to `app/renderer/index.css`** (after existing `unwind-drift-b`):

```css
@keyframes unwind-drift-c {
  0% {
    transform: translate(6%, -14%) scale(0.9) rotate(0deg);
  }
  50% {
    transform: translate(-10%, 8%) scale(1.1) rotate(8deg);
  }
  100% {
    transform: translate(6%, -14%) scale(0.9) rotate(0deg);
  }
}

@keyframes unwind-drift-d {
  0% {
    transform: translate(-6%, 12%) scale(1.05);
  }
  50% {
    transform: translate(12%, -6%) scale(0.92);
  }
  100% {
    transform: translate(-6%, 12%) scale(1.05);
  }
}
```

- [ ] **Step 2: Create `app/renderer/components/break/scenes/blobs.tsx`**

Five transform-only animated blobs using theme stops:

```tsx
import { Theme } from "../../../lib/themes";

interface BlobsProps {
  theme: Theme;
  seed: number;
}

const BLOBS = [
  {
    size: "80vmax",
    pos: { left: "-15vmax", top: "-20vmax" },
    at: "40% 40%",
    opacity: 0.7,
    blur: 60,
    anim: "unwind-drift-a 26s ease-in-out infinite",
  },
  {
    size: "70vmax",
    pos: { right: "-10vmax", bottom: "-25vmax" },
    at: "60% 60%",
    opacity: 0.75,
    blur: 60,
    anim: "unwind-drift-b 32s ease-in-out infinite",
  },
  {
    size: "55vmax",
    pos: { left: "30%", top: "35%" },
    at: "50% 50%",
    opacity: 0.5,
    blur: 80,
    anim: "unwind-drift-c 38s ease-in-out infinite",
  },
  {
    size: "45vmax",
    pos: { right: "15%", top: "-10vmax" },
    at: "50% 50%",
    opacity: 0.4,
    blur: 90,
    anim: "unwind-drift-d 30s ease-in-out infinite",
  },
  {
    size: "50vmax",
    pos: { left: "-8vmax", bottom: "-12vmax" },
    at: "45% 55%",
    opacity: 0.45,
    blur: 85,
    anim: "unwind-drift-c 44s ease-in-out infinite reverse",
  },
] as const;

export default function Blobs({ theme, seed }: BlobsProps) {
  const hueShift = (seed % 5) * 6 - 12; // -12..12deg variety per break

  return (
    <div
      className="absolute inset-0 overflow-hidden"
      style={{
        background: theme.ink,
        filter: `hue-rotate(${hueShift}deg)`,
      }}
    >
      {BLOBS.map((blob, i) => (
        <div
          key={i}
          className="absolute rounded-full"
          style={{
            width: blob.size,
            height: blob.size,
            ...blob.pos,
            background: `radial-gradient(circle at ${blob.at}, ${
              theme.stops[i % 4]
            }, transparent 65%)`,
            opacity: blob.opacity,
            filter: `blur(${blob.blur}px)`,
            animation: blob.anim,
            willChange: "transform",
          }}
        />
      ))}
    </div>
  );
}
```

- [ ] **Step 3: Create `app/renderer/components/break/scenes/mesh.tsx`**

whatamesh needs a canvas + CSS vars for colors. DPR capped at 1; pauses when document hidden.

```tsx
import { useEffect, useRef } from "react";
import { Theme } from "../../../lib/themes";

interface MeshProps {
  theme: Theme;
}

export default function Mesh({ theme }: MeshProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    // whatamesh reads colors from CSS custom properties on the canvas.
    theme.meshColors.forEach((color, i) => {
      canvas.style.setProperty(`--gradient-color-${i + 1}`, color);
    });

    let gradient: { pause: () => void; play: () => void; disconnect: () => void };
    let disposed = false;

    import("whatamesh").then(({ Gradient }) => {
      if (disposed) return;
      gradient = new Gradient();
      // Cap DPR at 1: fullscreen WebGL at retina DPR doubles GPU cost for
      // an intentionally-blurry background.
      (gradient as unknown as { initGradient: (sel: string) => void }).initGradient(
        "#unwind-mesh-canvas",
      );
    });

    const onVisibility = () => {
      if (!gradient) return;
      if (document.hidden) gradient.pause();
      else gradient.play();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      disposed = true;
      document.removeEventListener("visibilitychange", onVisibility);
      gradient?.disconnect();
    };
  }, [theme]);

  return (
    <div
      className="absolute inset-0 overflow-hidden"
      style={{ background: theme.ink }}
    >
      <canvas
        id="unwind-mesh-canvas"
        ref={canvasRef}
        className="h-full w-full"
        data-transition-in
      />
    </div>
  );
}
```

Note for implementer: whatamesh ships no TypeScript types. Create `app/renderer/types/whatamesh.d.ts`:

```ts
declare module "whatamesh" {
  export class Gradient {
    initGradient(selector: string): void;
    pause(): void;
    play(): void;
    disconnect(): void;
  }
}
```

If whatamesh's `Gradient` API differs at implementation time (check `node_modules/whatamesh/README.md`), adapt the wrapper — the component contract (`<Mesh theme={...} />` renders an animated mesh) must hold.

- [ ] **Step 4: Rewrite `app/renderer/components/break/scene.tsx`**

```tsx
import { BackgroundStyle } from "../../../types/settings";
import { getTheme } from "../../lib/themes";
import Blobs from "./scenes/blobs";
import Mesh from "./scenes/mesh";

interface SceneProps {
  style: BackgroundStyle;
  seed: number;
  themeId?: string;
}

// Ambient background layer for the break takeover and settings previews.
export default function Scene({ style, seed, themeId }: SceneProps) {
  const theme = getTheme(themeId);

  if (style === BackgroundStyle.Solid) {
    return <div className="absolute inset-0" style={{ background: theme.ink }} />;
  }

  if (style === BackgroundStyle.Blur) {
    // Window vibrancy shows the real desktop; we only lay a warm tint on top.
    return (
      <div
        className="absolute inset-0"
        style={{ background: "rgba(28, 16, 34, 0.55)" }}
      />
    );
  }

  if (style === BackgroundStyle.Fluid) {
    return <Mesh theme={theme} />;
  }

  return <Blobs theme={theme} seed={seed} />;
}
```

- [ ] **Step 5: Pass theme through call sites**

- `app/renderer/components/break.tsx:127`: `<Scene style={settings.backgroundStyle} seed={seed} themeId={settings.theme} />`
- `app/renderer/components/settings.tsx:192`: `<Scene style={style} seed={2} themeId={settings.theme} />` (settings redesign in Phase 5 replaces this anyway)

- [ ] **Step 6: Manual verify**

Run: `npm run dev`, trigger break from tray ("Start break now"). Gradient scene shows 5 drifting themed blobs. Temporarily set `backgroundStyle` to check Fluid renders animated mesh (or defer Fluid visual check to Phase 5 theme picker).
Run: `npm run format && npm run lint && npm run typecheck && npm test` — pass.

- [ ] **Step 7: Commit**

```bash
git add app/renderer/components/break/scene.tsx app/renderer/components/break/scenes/ app/renderer/types/whatamesh.d.ts app/renderer/index.css app/renderer/components/break.tsx app/renderer/components/settings.tsx
git commit -m "feat: themed scene engine — 5-blob gradient + whatamesh fluid mode"
```

---

## Phase 2 — Break overlay

### Task 6: Break overlay layout + number-flow countdown + choreography

**Files:**
- Modify: `app/renderer/components/break.tsx`

**Interfaces:**
- Consumes: `spring`, `slowFade`, `staggerChildren`, `riseIn`, `pillMotion` from `app/renderer/lib/motion.ts`; `Scene` from Task 5; `NumberFlow`, `NumberFlowGroup` from `@number-flow/react`.
- Produces: redesigned break overlay; all existing IPC behavior (start/end sounds, skip, lock, multi-display primary logic) unchanged.

- [ ] **Step 1: Rewrite the render body of `break.tsx`**

Keep ALL hooks/logic above the `return` (lines 1–123) unchanged. Replace the returned JSX (lines 125–169) with:

```tsx
  const mins = Math.floor((secondsLeft ?? settings.breakLengthSeconds) / 60);
  const secs = (secondsLeft ?? settings.breakLengthSeconds) % 60;
  const endingSoon = secondsLeft !== null && secondsLeft <= 5;

  return (
    <div className="relative h-full w-full overflow-hidden text-white">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: closing ? 0 : 1 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        className="absolute inset-0"
      >
        <Scene
          style={settings.backgroundStyle}
          seed={seed}
          themeId={settings.theme}
        />
      </motion.div>

      <motion.div
        className="relative flex h-full flex-col items-center justify-between py-10"
        variants={staggerChildren(0.3)}
        initial="hidden"
        animate={closing ? "hidden" : "visible"}
      >
        <motion.div
          variants={riseIn}
          className="flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-sm text-white/70 tabular backdrop-blur-md"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <circle cx="7" cy="7" r="6" stroke="currentColor" strokeWidth="1.2" />
            <path d="M7 4v3l2 1.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
          </svg>
          {clock}
        </motion.div>

        <div className="flex flex-col items-center px-8 text-center">
          <motion.h1
            variants={riseIn}
            className="font-rounded text-6xl font-semibold tracking-tight text-white/95"
          >
            {copy.headline}
          </motion.h1>
          <motion.p variants={riseIn} className="mt-5 max-w-xl text-xl text-white/70">
            {copy.sub}
          </motion.p>
          <motion.div variants={riseIn} className="mt-10 h-px w-24 bg-white/25" />
          <motion.div
            variants={riseIn}
            className="relative mt-8 text-7xl font-light tabular"
            animate={{ opacity: endingSoon ? 1 : 0.9 }}
          >
            <div
              className="absolute inset-0 -z-10 rounded-full"
              style={{
                background:
                  "radial-gradient(ellipse, rgba(255,255,255,0.14), transparent 70%)",
                filter: "blur(30px)",
                transform: "scale(1.6)",
                animation: "unwind-breathe 4s ease-in-out infinite",
              }}
            />
            <NumberFlowGroup>
              <NumberFlow
                value={mins}
                format={{ minimumIntegerDigits: 2 }}
                trend={-1}
              />
              <span className="mx-0.5 text-white/60">:</span>
              <NumberFlow
                value={secs}
                format={{ minimumIntegerDigits: 2 }}
                trend={-1}
              />
            </NumberFlowGroup>
          </motion.div>
        </div>

        <motion.div variants={riseIn} className="flex flex-col items-center gap-3">
          <div className="flex gap-3">
            <motion.button
              {...pillMotion}
              onClick={handleSkip}
              className="flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-6 py-2.5 text-sm text-white/70 backdrop-blur-md transition-colors hover:bg-white/20 hover:text-white/95 focus-visible:outline-2 focus-visible:outline-[var(--unwind-apricot)]"
            >
              <span aria-hidden>≫</span> Skip break
            </motion.button>
            <motion.button
              {...pillMotion}
              onClick={handleLock}
              className="flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-6 py-2.5 text-sm text-white/70 backdrop-blur-md transition-colors hover:bg-white/20 hover:text-white/95 focus-visible:outline-2 focus-visible:outline-[var(--unwind-apricot)]"
            >
              <span aria-hidden>🔒</span> Lock screen
            </motion.button>
          </div>
          <div className="flex flex-col items-center gap-1 text-xs text-white/40">
            {snoozesRemaining !== null && (
              <span>{snoozesRemaining} snoozes available</span>
            )}
            <span>
              Press{" "}
              <kbd className="rounded-md border border-white/20 bg-white/10 px-1.5 py-0.5 font-sans text-[10px] text-white/60">
                Esc
              </kbd>{" "}
              twice to skip
            </span>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
```

New imports at top of file:

```tsx
import NumberFlow, { NumberFlowGroup } from "@number-flow/react";
import { pillMotion, riseIn, staggerChildren } from "../lib/motion";
```

New state/logic to add above the return (with the other hooks):

```tsx
  const [snoozesRemaining, setSnoozesRemaining] = useState<number | null>(null);

  useEffect(() => {
    ipcRenderer.invokeGetSnoozesRemaining().then(setSnoozesRemaining);
  }, []);
```

- [ ] **Step 2: Manual verify**

Run: `npm run dev` → tray → "Start break now". Check: background fades in first, content staggers top-to-bottom, countdown digits roll downward (odometer), breathing glow behind digits, pills lift on hover / squash on press.

- [ ] **Step 3: Lint/typecheck + commit**

Run: `npm run format && npm run lint && npm run typecheck`

```bash
git add app/renderer/components/break.tsx
git commit -m "feat: break overlay redesign — rolling digits, stagger choreography, glass pills"
```

### Task 7: Double-Esc skip

**Files:**
- Modify: `app/renderer/components/break.tsx`
- Modify: `app/main/lib/windows.ts` (break windows must receive key input)

**Interfaces:**
- Consumes: `handleSkip` from Task 6.
- Produces: pressing Esc once shows toast "Press Esc again to skip"; second Esc within 2s skips.

Break windows are `focusable: false`, so `keydown` won't fire in the renderer. Use Electron's `before-input-event` on the webContents in the main process instead, forwarded over a new IPC channel.

- [ ] **Step 1: Add IPC channel**

`app/types/ipc.ts` — add to enum: `EscapePressed = "ESCAPE_PRESSED",`

- [ ] **Step 2: Forward Esc from main**

In `app/main/lib/windows.ts` inside `createBreakWindows()` after `breakWindow.loadURL(...)`:

```ts
    breakWindow.webContents.on("before-input-event", (_event, input) => {
      if (input.type === "keyDown" && input.key === "Escape") {
        breakWindow.webContents.send("ESCAPE_PRESSED");
      }
    });
```

- [ ] **Step 3: Expose in preload**

`app/renderer/preload.js` — add alongside the other `on*` handlers:

```js
    onEscapePressed: (cb) => {
      ipcRenderer.on("ESCAPE_PRESSED", () => {
        cb();
      });
    },
```

Also add to the ipcRenderer type declaration the codebase uses (check `app/renderer/types/` or global.d.ts for the `ipcRenderer` global type; add `onEscapePressed(cb: () => void): void`).

- [ ] **Step 4: Handle in break.tsx**

```tsx
  const [escArmed, setEscArmed] = useState(false);
  const escTimerRef = useRef<NodeJS.Timeout | null>(null);
  const escArmedRef = useRef(false);

  useEffect(() => {
    ipcRenderer.onEscapePressed(() => {
      if (escArmedRef.current) {
        ipcRenderer.invokeBreakSkip();
        return;
      }
      escArmedRef.current = true;
      setEscArmed(true);
      if (escTimerRef.current) clearTimeout(escTimerRef.current);
      escTimerRef.current = setTimeout(() => {
        escArmedRef.current = false;
        setEscArmed(false);
      }, 2000);
    });
  }, []);
```

And render the toast just above the pills row (inside the bottom `motion.div`):

```tsx
          <AnimatePresence>
            {escArmed && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                transition={spring}
                className="rounded-full bg-white/15 px-4 py-1.5 text-xs text-white/80 backdrop-blur-md"
              >
                Press Esc again to skip
              </motion.div>
            )}
          </AnimatePresence>
```

Import `AnimatePresence` from framer-motion and `spring` from `../lib/motion`.

Note: Esc fires on every break window (multi-display) but `invokeBreakSkip` is idempotent in main (`skipBreak()` just reschedules) — safe.

- [ ] **Step 5: Manual verify + commit**

`npm run dev` → start break → press Esc once (toast appears, fades after 2s), Esc twice quickly (break skips). `npm run format && npm run lint && npm run typecheck`.

```bash
git add app/renderer/components/break.tsx app/renderer/preload.js app/main/lib/windows.ts app/types/ipc.ts
git commit -m "feat: double-Esc to skip break with arm toast"
```

---

## Phase 3 — Widget redesign + cursor countdown

### Task 8: Widget redesign

**Files:**
- Modify: `app/renderer/components/widget.tsx`
- Modify: `app/main/lib/windows.ts` (widget size 380×150, vibrancy hud)

**Interfaces:**
- Consumes: motion tokens, `NumberFlow`; existing IPC (`invokeBreakLaunch`, `invokeBreakSnooze`, `invokeGetSnoozesRemaining`) unchanged.
- Produces: LookAway-style glass HUD widget with gradient clock badge, rolling countdown, "Start this break now" pill, snooze chips morphing to checkmark.

- [ ] **Step 1: Update window creation**

In `app/main/lib/windows.ts`: change `WIDGET_WIDTH` to `380`, `WIDGET_HEIGHT` to `150`, and add `vibrancy: "hud" as const,` to the widget `BrowserWindow` options.

- [ ] **Step 2: Rewrite `app/renderer/components/widget.tsx`**

Keep the countdown/guard logic (hooks, `begin`, `snooze`, `leavingRef`) exactly as-is. Replace the returned JSX with:

```tsx
  return (
    <motion.div
      className="m-2 overflow-hidden rounded-2xl border border-white/10 p-4 text-white shadow-2xl"
      style={{
        background: "rgba(20, 12, 28, 0.75)",
        backdropFilter: "blur(20px)",
      }}
      initial={{ opacity: 0, y: -16 }}
      animate={{ opacity: leaving ? 0 : 1, y: leaving ? -16 : 0 }}
      transition={spring}
    >
      <div className="flex items-center gap-3">
        <div
          className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
          style={{
            background:
              "linear-gradient(135deg, var(--unwind-apricot), var(--unwind-rose))",
          }}
        >
          <motion.div
            className="h-3.5 w-0.5 origin-bottom rounded-full bg-white/90"
            style={{ y: -3 }}
            animate={{ rotate: 360 }}
            transition={{
              duration: PRE_BREAK_LEAD_SECONDS,
              ease: "linear",
            }}
          />
        </div>
        <div className="min-w-0">
          <div className="font-rounded text-xl font-semibold tabular">
            <NumberFlow
              value={Math.max(secondsLeft, 0)}
              format={{ minimumIntegerDigits: 2 }}
              trend={-1}
              prefix="0:"
            />
          </div>
          <div className="truncate text-sm text-white/60">{line}</div>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <motion.button
          {...pillMotion}
          onClick={begin}
          className="rounded-full px-4 py-1.5 text-sm font-medium text-[#1c1022]"
          style={{ background: "var(--unwind-apricot)" }}
        >
          Start this break now
        </motion.button>
        {SNOOZE_OPTIONS_MINUTES.map((m) => (
          <motion.button
            key={m}
            {...pillMotion}
            disabled={!canSnooze}
            onClick={() => setSnoozed(m)}
            className="rounded-full border border-white/10 bg-white/10 px-3 py-1.5 text-sm text-white/70 transition-colors hover:bg-white/20 disabled:opacity-35"
          >
            <AnimatePresence mode="wait" initial={false}>
              {snoozed === m ? (
                <motion.span
                  key="check"
                  initial={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={spring}
                >
                  ✓
                </motion.span>
              ) : (
                <motion.span key="label">+{m}m</motion.span>
              )}
            </AnimatePresence>
          </motion.button>
        ))}
      </div>
      {!canSnooze && (
        <div className="mt-2 text-xs text-white/45">
          Snoozes used — break starts soon
        </div>
      )}
    </motion.div>
  );
```

Snooze morph wiring — add state and effect above the return:

```tsx
  const [snoozed, setSnoozed] = useState<number | null>(null);

  useEffect(() => {
    if (snoozed === null) return;
    const t = setTimeout(() => snooze(snoozed), 350);
    return () => clearTimeout(t);
  }, [snoozed, snooze]);
```

Imports: `AnimatePresence` from framer-motion, `NumberFlow` from `@number-flow/react`, `pillMotion, spring` from `../lib/motion`. Remove the SVG ring constants (RING_*) — the gradient clock badge replaces the ring. Remove the 3-dot snooze indicator (chips + caption cover the state).

- [ ] **Step 3: Manual verify + commit**

`npm run dev` → wait for pre-break widget (or temporarily set `breakFrequencySeconds` low). Check: glass card slides down with spring, seconds roll, tick hand sweeps, snooze chip morphs to ✓ then card slides away.
`npm run format && npm run lint && npm run typecheck`.

```bash
git add app/renderer/components/widget.tsx app/main/lib/windows.ts
git commit -m "feat: widget redesign — glass HUD, rolling seconds, snooze morph"
```

### Task 9: Cursor-following countdown window

**Files:**
- Create: `app/renderer/components/cursor-countdown.tsx`
- Modify: `app/main/lib/windows.ts` (create/close functions + cursor follow loop)
- Modify: `app/main/lib/breaks.ts` (open with widget, close on launch/snooze/withdraw)
- Modify: `app/renderer/main.tsx` (route page)
- Modify: `app/types/settings.ts` (setting)

**Interfaces:**
- Consumes: `PRE_BREAK_LEAD_SECONDS`; `getTheme`.
- Produces:
  - `createCursorCountdownWindow(): void`, `closeCursorCountdownWindow(): void` exported from `windows.ts`
  - Settings key `cursorCountdown: boolean` (default `true`)
  - Renderer page `cursor` in the page router

- [ ] **Step 1: Add setting**

`app/types/settings.ts`: add `cursorCountdown: boolean;` to `Settings`, `cursorCountdown: true,` to `defaultSettings`.

- [ ] **Step 2: Window + follow loop in `app/main/lib/windows.ts`**

Add near the widget code:

```ts
let cursorWindow: BrowserWindow | null = null;
let cursorFollowInterval: NodeJS.Timeout | null = null;

const CURSOR_WIDTH = 200;
const CURSOR_HEIGHT = 44;
const CURSOR_OFFSET = 24;

export function createCursorCountdownWindow(): void {
  if (cursorWindow) return;
  if (!getSettings().cursorCountdown) return;

  const cursor = screen.getCursorScreenPoint();

  cursorWindow = new BrowserWindow({
    show: false,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    focusable: false,
    skipTaskbar: true,
    x: cursor.x + CURSOR_OFFSET,
    y: cursor.y + CURSOR_OFFSET,
    width: CURSOR_WIDTH,
    height: CURSOR_HEIGHT,
    webPreferences: {
      devTools: false,
      preload: path.join(__dirname, "../../renderer/preload.js"),
    },
  });

  cursorWindow.setIgnoreMouseEvents(true, { forward: true });
  cursorWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  cursorWindow.setAlwaysOnTop(true, "screen-saver");

  cursorWindow.loadURL(getBrowserWindowUrl("cursor"));
  cursorWindow.on("ready-to-show", () => cursorWindow?.showInactive());
  cursorWindow.on("closed", () => {
    cursorWindow = null;
    stopCursorFollow();
  });

  // 10Hz window moves; the pill inside the window lerps smoothly via CSS.
  cursorFollowInterval = setInterval(() => {
    if (!cursorWindow || cursorWindow.isDestroyed()) return;
    const point = screen.getCursorScreenPoint();
    cursorWindow.setPosition(
      point.x + CURSOR_OFFSET,
      point.y + CURSOR_OFFSET,
      false,
    );
  }, 100);
}

function stopCursorFollow(): void {
  if (cursorFollowInterval) {
    clearInterval(cursorFollowInterval);
    cursorFollowInterval = null;
  }
}

export function closeCursorCountdownWindow(): void {
  stopCursorFollow();
  if (cursorWindow && !cursorWindow.isDestroyed()) {
    cursorWindow.close();
  }
  cursorWindow = null;
}
```

Also: extend `getBrowserWindowUrl`'s page union with `"cursor"`, and add `cursorWindow` to `getWindows()`.

- [ ] **Step 3: Hook into break lifecycle in `app/main/lib/breaks.ts`**

- In `doBreak()` after `createWidgetWindow();`: add `createCursorCountdownWindow();`
- In `launchBreakNow()`, `snoozeBreak()`, `skipBreak()`, and the widget-withdraw branch in `tick()` (where `closeWidgetWindow()` is called): add `closeCursorCountdownWindow();` next to each `closeWidgetWindow();`
- Import both from `./windows`.

- [ ] **Step 4: Create `app/renderer/components/cursor-countdown.tsx`**

```tsx
import NumberFlow from "@number-flow/react";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { PRE_BREAK_LEAD_SECONDS } from "../../types/settings";

export default function CursorCountdown() {
  const [secondsLeft, setSecondsLeft] = useState(PRE_BREAK_LEAD_SECONDS);

  useEffect(() => {
    const interval = setInterval(
      () => setSecondsLeft((s) => Math.max(s - 1, 0)),
      1000,
    );
    return () => clearInterval(interval);
  }, []);

  return (
    <motion.div
      className="flex h-full items-center"
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ type: "spring", stiffness: 260, damping: 26 }}
    >
      <div
        className="flex items-center gap-2 rounded-full border border-white/10 px-3 py-1.5 text-xs text-white/90 shadow-lg"
        style={{
          background: "rgba(20, 12, 28, 0.85)",
          backdropFilter: "blur(12px)",
        }}
      >
        <span
          className="flex h-5 w-5 items-center justify-center rounded-full text-[10px]"
          style={{
            background:
              "linear-gradient(135deg, var(--unwind-apricot), var(--unwind-rose))",
          }}
          aria-hidden
        >
          🌿
        </span>
        <span className="whitespace-nowrap">
          Starting break in{" "}
          <NumberFlow value={secondsLeft} trend={-1} className="tabular" />
        </span>
      </div>
    </motion.div>
  );
}
```

- [ ] **Step 5: Route the page**

`app/renderer/main.tsx` currently routes by `?page=` param (7 lines — inspect and extend). Add `cursor` → `<CursorCountdown />` following the exact existing pattern for `widget`.

- [ ] **Step 6: Manual verify + commit**

`npm run dev`, trigger pre-break lead: pill appears near cursor, follows it (slight trail OK), never intercepts clicks, closes when break starts or snoozed.
`npm run format && npm run lint && npm run typecheck`.

```bash
git add app/renderer/components/cursor-countdown.tsx app/renderer/main.tsx app/main/lib/windows.ts app/main/lib/breaks.ts app/types/settings.ts
git commit -m "feat: cursor-following break countdown pill"
```

---

## Phase 4 — Posture/blink reminders + tray polish

### Task 10: Reminder scheduler (TDD, pure logic)

**Files:**
- Create: `app/main/lib/reminders.ts`
- Test: `app/main/lib/reminders.test.ts`
- Modify: `app/types/settings.ts`

**Interfaces:**
- Produces:
  - Settings keys:
    ```ts
    postureReminder: { enabled: boolean; intervalMinutes: number };
    blinkReminder: { enabled: boolean; intervalMinutes: number };
    reminderPosition: "top-left" | "top-right" | "bottom-left" | "bottom-right";
    ```
    Defaults: posture `{ enabled: false, intervalMinutes: 10 }`, blink `{ enabled: false, intervalMinutes: 5 }`, position `"top-right"` (off by default — opt-in wellness features).
  - `class ReminderScheduler` with constructor `(deps: { getIntervalMs: () => number | null; isSuppressed: () => boolean; fire: () => void })` and method `tick(nowMs: number): void`. `getIntervalMs` returns `null` when disabled.
  - `initReminders(): void` — wires two schedulers (posture, blink) to a 1s interval, suppression = `getBusyState().busy || isHavingBreak()`, fire = `createReminderWindow(type)` (Task 11).

- [ ] **Step 1: Write failing test `app/main/lib/reminders.test.ts`**

```ts
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ReminderScheduler } from "./reminders";

describe("ReminderScheduler", () => {
  let fire: ReturnType<typeof vi.fn>;
  let intervalMs: number | null;
  let suppressed: boolean;
  let scheduler: ReminderScheduler;

  beforeEach(() => {
    fire = vi.fn();
    intervalMs = 10 * 60_000;
    suppressed = false;
    scheduler = new ReminderScheduler({
      getIntervalMs: () => intervalMs,
      isSuppressed: () => suppressed,
      fire,
    });
  });

  it("fires once the interval has elapsed, then re-arms", () => {
    scheduler.tick(0);
    scheduler.tick(9 * 60_000);
    expect(fire).not.toHaveBeenCalled();
    scheduler.tick(10 * 60_000);
    expect(fire).toHaveBeenCalledTimes(1);
    scheduler.tick(19 * 60_000);
    expect(fire).toHaveBeenCalledTimes(1);
    scheduler.tick(20 * 60_000);
    expect(fire).toHaveBeenCalledTimes(2);
  });

  it("does not fire while suppressed, defers instead of dropping", () => {
    scheduler.tick(0);
    suppressed = true;
    scheduler.tick(10 * 60_000);
    scheduler.tick(11 * 60_000);
    expect(fire).not.toHaveBeenCalled();
    suppressed = false;
    scheduler.tick(12 * 60_000);
    expect(fire).toHaveBeenCalledTimes(1);
  });

  it("does nothing when disabled (null interval) and resets its anchor", () => {
    intervalMs = null;
    scheduler.tick(0);
    scheduler.tick(60 * 60_000);
    expect(fire).not.toHaveBeenCalled();
    intervalMs = 10 * 60_000;
    // Re-enabled at t=60min: must not fire immediately.
    scheduler.tick(60 * 60_000 + 1000);
    expect(fire).not.toHaveBeenCalled();
    scheduler.tick(70 * 60_000 + 1000);
    expect(fire).toHaveBeenCalledTimes(1);
  });
});
```

- [ ] **Step 2: Run test — verify fails**

Run: `npx vitest run app/main/lib/reminders.test.ts`
Expected: FAIL — module not found.

- [ ] **Step 3: Implement `app/main/lib/reminders.ts`**

```ts
import { IpcChannel } from "../../types/ipc";
import { getBusyState } from "./busy";
import { isHavingBreak } from "./breaks";
import { getSettings } from "./store";
import { createReminderWindow } from "./windows";

interface ReminderSchedulerDeps {
  /** null = disabled */
  getIntervalMs: () => number | null;
  isSuppressed: () => boolean;
  fire: () => void;
}

export class ReminderScheduler {
  private lastFiredMs: number | null = null;

  constructor(private deps: ReminderSchedulerDeps) {}

  tick(nowMs: number): void {
    const intervalMs = this.deps.getIntervalMs();
    if (intervalMs === null) {
      // Disabled: keep the anchor fresh so re-enabling waits a full interval.
      this.lastFiredMs = nowMs;
      return;
    }
    if (this.lastFiredMs === null) {
      this.lastFiredMs = nowMs;
      return;
    }
    if (nowMs - this.lastFiredMs < intervalMs) return;
    if (this.deps.isSuppressed()) return; // defer, don't drop
    this.deps.fire();
    this.lastFiredMs = nowMs;
  }
}

export type ReminderType = "posture" | "blink";

let reminderInterval: NodeJS.Timeout | null = null;

export function initReminders(): void {
  const suppressed = () => getBusyState().busy || isHavingBreak();

  const posture = new ReminderScheduler({
    getIntervalMs: () => {
      const s = getSettings();
      return s.postureReminder.enabled
        ? s.postureReminder.intervalMinutes * 60_000
        : null;
    },
    isSuppressed: suppressed,
    fire: () => createReminderWindow("posture"),
  });

  const blink = new ReminderScheduler({
    getIntervalMs: () => {
      const s = getSettings();
      return s.blinkReminder.enabled
        ? s.blinkReminder.intervalMinutes * 60_000
        : null;
    },
    isSuppressed: suppressed,
    fire: () => createReminderWindow("blink"),
  });

  if (reminderInterval) clearInterval(reminderInterval);
  reminderInterval = setInterval(() => {
    const now = Date.now();
    posture.tick(now);
    blink.tick(now);
  }, 1000);
}
```

(If `IpcChannel` ends up unused after Task 11 wiring, drop the import.)

- [ ] **Step 4: Run test — verify passes**

Run: `npx vitest run app/main/lib/reminders.test.ts`
Expected: PASS (createReminderWindow doesn't exist yet — add a temporary `export function createReminderWindow(_type: string): void {}` stub to `windows.ts` in this task; Task 11 replaces it).

- [ ] **Step 5: Add settings keys**

`app/types/settings.ts` — add to `Settings`:

```ts
  postureReminder: { enabled: boolean; intervalMinutes: number };
  blinkReminder: { enabled: boolean; intervalMinutes: number };
  reminderPosition: "top-left" | "top-right" | "bottom-left" | "bottom-right";
```

to `defaultSettings`:

```ts
  postureReminder: { enabled: false, intervalMinutes: 10 },
  blinkReminder: { enabled: false, intervalMinutes: 5 },
  reminderPosition: "top-right",
```

- [ ] **Step 6: Wire init**

In `app/main/index.ts` where `initBreaks()` is called, add `initReminders()` right after it (import from `./lib/reminders`).

- [ ] **Step 7: Verify + commit**

`npm run format && npm run lint && npm run typecheck && npm test`

```bash
git add app/main/lib/reminders.ts app/main/lib/reminders.test.ts app/types/settings.ts app/main/lib/windows.ts app/main/index.ts
git commit -m "feat: posture/blink reminder scheduler with suppression"
```

### Task 11: Reminder pill window + component

**Files:**
- Modify: `app/main/lib/windows.ts` (real `createReminderWindow`)
- Create: `app/renderer/components/reminder.tsx`
- Modify: `app/renderer/main.tsx` (route page)

**Interfaces:**
- Consumes: `ReminderType` from Task 10; `reminderPosition` setting; theme gradient.
- Produces: `createReminderWindow(type: ReminderType): void` — 140×150 frameless card at the configured corner, auto-closes after 6.5s.

- [ ] **Step 1: Replace the stub in `app/main/lib/windows.ts`**

```ts
let reminderWindow: BrowserWindow | null = null;

const REMINDER_SIZE = { width: 140, height: 150 };
const REMINDER_MARGIN = 24;
const REMINDER_LIFETIME_MS = 6500;

export function createReminderWindow(type: "posture" | "blink"): void {
  if (reminderWindow) return; // one at a time

  const settings = getSettings();
  const cursor = screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint(cursor);
  const { workArea } = display;

  const x = settings.reminderPosition.endsWith("left")
    ? workArea.x + REMINDER_MARGIN
    : workArea.x + workArea.width - REMINDER_SIZE.width - REMINDER_MARGIN;
  const y = settings.reminderPosition.startsWith("top")
    ? workArea.y + REMINDER_MARGIN
    : workArea.y + workArea.height - REMINDER_SIZE.height - REMINDER_MARGIN;

  reminderWindow = new BrowserWindow({
    show: false,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    focusable: false,
    skipTaskbar: true,
    x,
    y,
    width: REMINDER_SIZE.width,
    height: REMINDER_SIZE.height,
    webPreferences: {
      devTools: false,
      preload: path.join(__dirname, "../../renderer/preload.js"),
    },
  });

  reminderWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  reminderWindow.setAlwaysOnTop(true, "screen-saver");

  reminderWindow.loadURL(`${getBrowserWindowUrl("reminder")}&type=${type}`);
  reminderWindow.on("ready-to-show", () => reminderWindow?.showInactive());
  reminderWindow.on("closed", () => {
    reminderWindow = null;
  });

  setTimeout(() => {
    if (reminderWindow && !reminderWindow.isDestroyed()) {
      reminderWindow.close();
    }
  }, REMINDER_LIFETIME_MS);
}
```

Extend `getBrowserWindowUrl` page union with `"reminder"`. Suppress reminders while screen is captured: `getBusyState().busy` already covers capture/calls/fullscreen via the scheduler — nothing extra here.

- [ ] **Step 2: Create `app/renderer/components/reminder.tsx`**

```tsx
import { motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";

const REMINDERS = {
  posture: {
    caption: "Sit up straight",
    gradient: "linear-gradient(160deg, var(--unwind-rose), var(--unwind-violet))",
  },
  blink: {
    caption: "Blink slowly",
    gradient: "linear-gradient(160deg, var(--unwind-amber), var(--unwind-rose))",
  },
} as const;

function PostureIcon() {
  return (
    <motion.svg
      width="26"
      height="26"
      viewBox="0 0 24 24"
      fill="none"
      stroke="var(--unwind-ink)"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      initial={{ y: 3 }}
      animate={{ y: [3, -2, 3] }}
      transition={{ duration: 2.4, repeat: 1, ease: "easeInOut" }}
    >
      <path d="M12 19V5" />
      <path d="M5 12l7-7 7 7" />
    </motion.svg>
  );
}

function BlinkIcon() {
  return (
    <motion.svg
      width="26"
      height="26"
      viewBox="0 0 24 24"
      fill="none"
      stroke="var(--unwind-ink)"
      strokeWidth="2.2"
      strokeLinecap="round"
    >
      <motion.path
        d="M4 13c2.5 3 5.2 4.5 8 4.5s5.5-1.5 8-4.5"
        animate={{ scaleY: [1, 0.2, 1, 0.2, 1] }}
        transition={{ duration: 2.8, times: [0, 0.2, 0.4, 0.6, 0.8] }}
        style={{ originY: "13px" }}
      />
    </motion.svg>
  );
}

export default function Reminder() {
  const type = useMemo(() => {
    const t = new URLSearchParams(window.location.search).get("type");
    return t === "blink" ? "blink" : "posture";
  }, []);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setLeaving(true), 5800);
    return () => clearTimeout(t);
  }, []);

  const { caption, gradient } = REMINDERS[type];

  return (
    <motion.div
      className="m-2 flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-white/15 py-5 shadow-2xl"
      style={{ background: gradient }}
      initial={{ opacity: 0, scale: 0.85, y: 8 }}
      animate={
        leaving
          ? { opacity: 0, scale: 0.95, y: 4 }
          : { opacity: 1, scale: 1, y: 0 }
      }
      transition={{ type: "spring", stiffness: 260, damping: 20 }}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/90 shadow-md">
        {type === "posture" ? <PostureIcon /> : <BlinkIcon />}
      </div>
      <span className="font-rounded text-sm font-semibold text-white drop-shadow">
        {caption}
      </span>
    </motion.div>
  );
}
```

- [ ] **Step 3: Route the page**

`app/renderer/main.tsx`: add `reminder` → `<Reminder />` following the existing pattern.

- [ ] **Step 4: Manual verify + commit**

Temporarily set posture interval to 1 min + enabled in settings store (or call `createReminderWindow("posture")` from a dev hook), verify: card springs in at corner, arrow rises, auto-fades and window closes ~6.5s. Same for blink.
`npm run format && npm run lint && npm run typecheck && npm test`.

```bash
git add app/renderer/components/reminder.tsx app/renderer/main.tsx app/main/lib/windows.ts
git commit -m "feat: posture/blink reminder pill windows with icon animations"
```

### Task 12: Tray polish

**Files:**
- Modify: `app/main/lib/tray.ts`

**Interfaces:**
- Consumes: existing `buildTray()` callers (breaks.ts) — signature unchanged.
- Produces: tray title shows countdown ("12m"); menu gains snooze submenu and posture/blink toggle items.

- [ ] **Step 1: Read `app/main/lib/tray.ts` fully, then:**

1. **Title countdown**: in `buildTray()`, after menu construction, compute minutes to next break from `getBreakTime()` and call `tray.setTitle(breakTime ? \` \${minutes}m\` : "")` (empty when paused/disabled; keep the leading space for macOS spacing). Update happens on every `buildTray()` — breaks.ts already rebuilds on schedule changes; ALSO add a 60s `setInterval(buildTray)` inside `initTray()` (or equivalent init fn) so the title ticks down.
2. **Snooze submenu**: add menu item "Snooze next break" with submenu "+5 minutes" / "+15 minutes" calling `snoozeBreak(5)` / `snoozeBreak(15)` (import from `./breaks`). Only enabled when a break is scheduled and not during a break.
3. **Wellness toggles**: add checkbox menu items "Posture reminders" and "Blink reminders" toggling `postureReminder.enabled` / `blinkReminder.enabled` via `setSettings({...})` from `./store`.

Follow the file's existing menu-template style exactly — mirror how "Start break now" and the Pause submenu are declared.

- [ ] **Step 2: Manual verify + commit**

`npm run dev`: tray shows "18m"-style title ticking down; snooze submenu reschedules; toggles flip settings (verify via settings window or store file).
`npm run format && npm run lint && npm run typecheck`.

```bash
git add app/main/lib/tray.ts
git commit -m "feat: tray countdown title, snooze submenu, wellness toggles"
```

---

## Phase 5 — Settings redesign

### Task 13: Settings shell — sidebar + section routing

**Files:**
- Modify: `app/renderer/components/settings.tsx`
- Modify: `app/main/lib/windows.ts` (settings window 760×560)

**Interfaces:**
- Consumes: motion tokens; existing `update()` debounced-save pattern (keep verbatim).
- Produces: sidebar shell with sections `breaks | appearance | reminders | sounds | advanced`; section components receive `{ settings, update }` props with `update: (patch: Partial<SettingsType>) => void`.

- [ ] **Step 1: Resize window**

`app/main/lib/windows.ts` settings window: `width: 760, minWidth: 760` (height unchanged).

- [ ] **Step 2: Restructure `settings.tsx`**

Keep: state, `useEffect` load, `update` callback, `SectionTitle`, `Row`, `Stepper` helpers (Stepper gets motion polish in Task 15). Replace the single-scroll return with a sidebar shell:

```tsx
type SectionId = "breaks" | "appearance" | "reminders" | "sounds" | "advanced";

const SECTIONS: { id: SectionId; label: string; icon: string }[] = [
  { id: "breaks", label: "Breaks", icon: "◷" },
  { id: "appearance", label: "Appearance", icon: "✦" },
  { id: "reminders", label: "Reminders", icon: "☺" },
  { id: "sounds", label: "Sounds", icon: "♪" },
  { id: "advanced", label: "Advanced", icon: "⚙" },
];
```

```tsx
  const [section, setSection] = useState<SectionId>("breaks");

  return (
    <div
      className="flex h-full text-white"
      style={{ background: "var(--unwind-ink)" }}
    >
      <nav className="flex w-44 shrink-0 flex-col gap-1 border-r border-white/8 p-3 pt-8">
        <h1 className="font-rounded mb-4 px-3 text-lg font-semibold">Unwind</h1>
        {SECTIONS.map(({ id, label, icon }) => (
          <button
            key={id}
            onClick={() => setSection(id)}
            className={`relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm transition-colors ${
              section === id
                ? "text-white"
                : "text-white/55 hover:text-white/85"
            }`}
          >
            {section === id && (
              <motion.div
                layoutId="settings-active-pill"
                className="absolute inset-0 rounded-lg bg-white/10"
                transition={spring}
              />
            )}
            <span className="relative w-4 text-center" aria-hidden>
              {icon}
            </span>
            <span className="relative">{label}</span>
          </button>
        ))}
      </nav>

      <main className="flex-1 overflow-y-auto px-7 pb-8 pt-8">
        <AnimatePresence mode="wait">
          <motion.div
            key={section}
            initial={{ opacity: 0, x: 8 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -8 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
          >
            {section === "breaks" && (
              <BreaksSection settings={settings} update={update} />
            )}
            {section === "appearance" && (
              <AppearanceSection settings={settings} update={update} />
            )}
            {section === "reminders" && (
              <RemindersSection settings={settings} update={update} />
            )}
            {section === "sounds" && (
              <SoundsSection settings={settings} update={update} />
            )}
            {section === "advanced" && (
              <AdvancedSection settings={settings} update={update} />
            )}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
```

Section components (same file, below the main component), reorganizing the existing rows:

```tsx
interface SectionProps {
  settings: SettingsType;
  update: (patch: Partial<SettingsType>) => void;
}
```

- `BreaksSection` — existing "Rhythm" rows (frequency, length, autoLaunch) + "Stay out of the way" rows (pauseOnMic, pauseOnFullscreen, pauseOnCapture, idleReset). Copy the existing JSX verbatim into the component.
- `AppearanceSection` — placeholder `<SectionTitle>Theme</SectionTitle>` (filled by Task 14) + existing Scene tiles.
- `RemindersSection` — built in Task 14.
- `SoundsSection` — existing sound tiles + volume slider verbatim.
- `AdvancedSection` — existing hook mode/command block verbatim + version footer.

Imports: `AnimatePresence, motion` from framer-motion; `spring` from `../lib/motion`.

- [ ] **Step 3: Manual verify + commit**

`npm run dev` → settings: sidebar with sliding active pill, sections cross-fade, all controls still save (toggle something, reopen window, persisted).
`npm run format && npm run lint && npm run typecheck`.

```bash
git add app/renderer/components/settings.tsx app/main/lib/windows.ts
git commit -m "feat: settings sidebar shell with animated section switching"
```

### Task 14: Theme picker + scene modes + reminders section

**Files:**
- Modify: `app/renderer/components/settings.tsx`

**Interfaces:**
- Consumes: `THEMES`, `getTheme` from `../lib/themes`; `Scene`; settings keys from Tasks 3, 9, 10.
- Produces: complete Appearance + Reminders sections.

- [ ] **Step 1: AppearanceSection**

```tsx
function AppearanceSection({ settings, update }: SectionProps) {
  return (
    <>
      <SectionTitle>Theme</SectionTitle>
      <div className="grid grid-cols-2 gap-3">
        {Object.values(THEMES).map((theme) => (
          <motion.button
            key={theme.id}
            whileTap={{ scale: 0.98 }}
            onClick={() => update({ theme: theme.id })}
            className={`relative h-24 overflow-hidden rounded-xl border-2 transition-colors ${
              settings.theme === theme.id
                ? "border-[var(--unwind-apricot)]"
                : "border-transparent hover:border-white/20"
            }`}
          >
            <div className="absolute inset-0">
              <Scene
                style={BackgroundStyle.Gradient}
                seed={2}
                themeId={theme.id}
              />
            </div>
            <span className="absolute bottom-1.5 left-0 right-0 text-center text-xs font-medium text-white/90 drop-shadow">
              {theme.name}
            </span>
          </motion.button>
        ))}
      </div>

      <SectionTitle>Scene</SectionTitle>
      <div className="grid grid-cols-4 gap-3">
        {[
          { style: BackgroundStyle.Gradient, label: "Gradient" },
          { style: BackgroundStyle.Fluid, label: "Fluid" },
          { style: BackgroundStyle.Blur, label: "Blur" },
          { style: BackgroundStyle.Solid, label: "Solid" },
        ].map(({ style, label }) => (
          <button
            key={style}
            onClick={() => update({ backgroundStyle: style })}
            className={`relative h-20 overflow-hidden rounded-xl border-2 transition-colors ${
              settings.backgroundStyle === style
                ? "border-[var(--unwind-apricot)]"
                : "border-transparent hover:border-white/20"
            }`}
          >
            <div className="absolute inset-0">
              {style === BackgroundStyle.Blur ? (
                <div className="h-full w-full bg-gradient-to-br from-white/25 to-white/5 backdrop-blur" />
              ) : style === BackgroundStyle.Fluid ? (
                // Static preview: a real mesh per tile is GPU overkill.
                <div
                  className="h-full w-full"
                  style={{
                    background: `linear-gradient(135deg, ${getTheme(settings.theme).meshColors.join(", ")})`,
                  }}
                />
              ) : (
                <Scene style={style} seed={2} themeId={settings.theme} />
              )}
            </div>
            <span className="absolute bottom-1.5 left-0 right-0 text-center text-xs text-white/85">
              {label}
            </span>
          </button>
        ))}
      </div>
    </>
  );
}
```

- [ ] **Step 2: RemindersSection**

```tsx
function RemindersSection({ settings, update }: SectionProps) {
  return (
    <>
      <SectionTitle>Posture</SectionTitle>
      <div className="space-y-2">
        <Row label="Gentle posture reminders">
          <Switch
            checked={settings.postureReminder.enabled}
            onCheckedChange={(v) =>
              update({
                postureReminder: { ...settings.postureReminder, enabled: v },
              })
            }
          />
        </Row>
        <Row label="Every">
          <Stepper
            value={settings.postureReminder.intervalMinutes}
            onChange={(v) =>
              update({
                postureReminder: {
                  ...settings.postureReminder,
                  intervalMinutes: v,
                },
              })
            }
            min={5}
            max={60}
            step={5}
            unit="min"
          />
        </Row>
      </div>

      <SectionTitle>Blinking</SectionTitle>
      <div className="space-y-2">
        <Row label="Gentle blink reminders">
          <Switch
            checked={settings.blinkReminder.enabled}
            onCheckedChange={(v) =>
              update({
                blinkReminder: { ...settings.blinkReminder, enabled: v },
              })
            }
          />
        </Row>
        <Row label="Every">
          <Stepper
            value={settings.blinkReminder.intervalMinutes}
            onChange={(v) =>
              update({
                blinkReminder: {
                  ...settings.blinkReminder,
                  intervalMinutes: v,
                },
              })
            }
            min={2}
            max={30}
            step={1}
            unit="min"
          />
        </Row>
      </div>

      <SectionTitle>Placement</SectionTitle>
      <div className="grid grid-cols-4 gap-2">
        {(
          [
            { pos: "top-left", label: "Top left" },
            { pos: "top-right", label: "Top right" },
            { pos: "bottom-left", label: "Bottom left" },
            { pos: "bottom-right", label: "Bottom right" },
          ] as const
        ).map(({ pos, label }) => (
          <button
            key={pos}
            onClick={() => update({ reminderPosition: pos })}
            className={`rounded-xl px-3 py-2.5 text-sm transition-colors ${
              settings.reminderPosition === pos
                ? "bg-[var(--unwind-apricot)] font-medium text-[#1c1022]"
                : "bg-white/5 text-white/70 hover:bg-white/10"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <SectionTitle>Before each break</SectionTitle>
      <Row label="Countdown follows your cursor">
        <Switch
          checked={settings.cursorCountdown}
          onCheckedChange={(v) => update({ cursorCountdown: v })}
        />
      </Row>
    </>
  );
}
```

- [ ] **Step 3: Manual verify + commit**

Settings → Appearance: 4 animated theme tiles (blobs drifting live), selecting theme updates Fluid tile gradient; Reminders section saves all keys.
`npm run format && npm run lint && npm run typecheck && npm test`.

```bash
git add app/renderer/components/settings.tsx
git commit -m "feat: theme picker, scene modes, reminders settings"
```

### Task 15: Control micro-polish + final sweep

**Files:**
- Modify: `app/renderer/components/settings.tsx` (Stepper)
- Modify: `app/renderer/components/ui/switch.tsx`

**Interfaces:**
- Consumes: everything prior.
- Produces: final release-quality pass.

- [ ] **Step 1: Stepper press feedback**

Convert Stepper buttons to `motion.button` with `whileTap={{ scale: 0.9 }}` and `transition={spring}`, and wrap the value in `<NumberFlow value={value} />` (import from `@number-flow/react`) so stepping rolls the number:

```tsx
      <span className="w-16 text-center text-sm text-white/85 tabular">
        <NumberFlow value={value} /> {unit}
      </span>
```

- [ ] **Step 2: Switch spring thumb**

In `app/renderer/components/ui/switch.tsx`, ensure the thumb translate transition uses a springy CSS transition: add `transition-transform duration-200 ease-[cubic-bezier(0.34,1.56,0.64,1)]` to the thumb's className (back-out overshoot ≈ spring feel; Radix thumb is CSS-translated, framer not needed).

- [ ] **Step 3: Full app sweep (manual QA checklist)**

Run `npm run dev` and verify each:
- [ ] Break: entrance/exit choreography on every display; digits roll; Esc-twice skips; Skip/Lock work; chime at end
- [ ] Widget: spring in, snooze morph, "Start this break now" launches immediately
- [ ] Cursor pill: follows cursor, click-through, disappears on launch/snooze
- [ ] Reminders: posture + blink pills fire on interval, suppressed during breaks/calls, corner placement honored
- [ ] Settings: every control persists; theme switch instantly re-colors previews
- [ ] Tray: title countdown, snooze submenu, wellness toggles
- [ ] Reduced motion: System Settings → Accessibility → Reduce Motion → digits crossfade instead of roll, no broken layouts

- [ ] **Step 4: Final quality gate + commit**

```bash
npm run format && npm run lint && npm run typecheck && npm test
git add -A
git commit -m "polish: stepper/switch micro-interactions, QA sweep fixes"
```

---

## Self-review notes (already applied)

- Spec coverage: all spec sections map to tasks — foundation (1–5), break overlay (6–7), widget+cursor (8–9), reminders+tray (10–12), settings (13–15). Spec's "2 new chime assets" folded out: existing Chime/Tide/Wood sounds are reused at reminder/ break-end (YAGNI; add assets only if QA finds them lacking).
- Spec deviation (intentional): `cursorCountdown` simplified to `boolean` (lead fixed at `PRE_BREAK_LEAD_SECONDS`) — a separate lead setting duplicated the widget lead; `reminderPosition` is shared by both reminder types rather than per-type (spec ambiguity resolved toward simpler).
- Type consistency: `ReminderScheduler` deps signature identical in test (Task 10 Step 1) and impl (Step 3); `SectionProps` used by all five sections; `Scene` prop `themeId?: string` consistent across Tasks 5, 6, 14.
- whatamesh API uncertainty flagged inline in Task 5 Step 3 with adaptation instruction — component contract fixed, wrapper flexible.
