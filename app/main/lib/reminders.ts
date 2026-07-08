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
  // Required lazily (rather than as static top-level imports) so that
  // importing `ReminderScheduler` for unit tests doesn't eagerly load
  // Electron-dependent modules (busy/breaks/store/windows), which only
  // work correctly inside a running Electron app.
  const { getBusyState } = require("./busy") as typeof import("./busy");
  const { isHavingBreak } = require("./breaks") as typeof import("./breaks");
  const { getSettings } = require("./store") as typeof import("./store");
  const { createReminderWindow } =
    require("./windows") as typeof import("./windows");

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
