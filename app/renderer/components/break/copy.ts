export interface BreakCopy {
  headline: string;
  sub: string;
}

export const BREAK_COPY: BreakCopy[] = [
  {
    headline: "Let your eyes wander",
    sub: "Find the farthest thing you can see and rest there a while.",
  },
  {
    headline: "Eyes off, world on",
    sub: "Look out a window. Twenty seconds is all this takes.",
  },
  {
    headline: "Unclench. Look up.",
    sub: "Drop your shoulders and settle your gaze somewhere distant.",
  },
  {
    headline: "Somewhere far away",
    sub: "Give your eyes the horizon for a moment.",
  },
  {
    headline: "A slow blink or two",
    sub: "Soften your gaze on the most distant thing around.",
  },
];

export const WIDGET_LINES: string[] = [
  "Almost time. Your eyes will thank you.",
  "A short pause is coming up.",
  "Twenty seconds of far away, soon.",
];

export function pick<T>(pool: T[], seed: number): T {
  return pool[Math.abs(seed) % pool.length];
}
