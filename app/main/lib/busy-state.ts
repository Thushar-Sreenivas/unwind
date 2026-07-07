import { BUSY_GRACE_MS } from "../../types/settings";

export interface SentinelSample {
  micActive: boolean;
  fullscreenApp: string | null;
  displayCaptured: boolean;
}

export type BusyReason = "call" | "fullscreen" | "capture";

export interface BusyToggles {
  mic: boolean;
  fullscreen: boolean;
  capture: boolean;
}

export class BusyTracker {
  private lastBusyAtMs: number | null = null;
  private currentReason: BusyReason | null = null;

  update(sample: SentinelSample, toggles: BusyToggles, nowMs: number): void {
    let reason: BusyReason | null = null;
    if (toggles.mic && sample.micActive) reason = "call";
    else if (toggles.capture && sample.displayCaptured) reason = "capture";
    else if (toggles.fullscreen && sample.fullscreenApp !== null)
      reason = "fullscreen";

    this.currentReason = reason;
    if (reason !== null) {
      this.lastBusyAtMs = nowMs;
    }
  }

  // Busy while a signal is live, and through the grace window after it clears.
  isBusy(nowMs: number): boolean {
    if (this.lastBusyAtMs === null) return false;
    return nowMs - this.lastBusyAtMs < BUSY_GRACE_MS;
  }

  reason(): BusyReason | null {
    return this.currentReason;
  }
}
