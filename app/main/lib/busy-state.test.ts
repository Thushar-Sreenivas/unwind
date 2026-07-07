import { describe, expect, it } from "vitest";
import { BUSY_GRACE_MS } from "../../types/settings";
import { BusyTracker } from "./busy-state";

const idle = { micActive: false, fullscreenApp: null, displayCaptured: false };
const onCall = { ...idle, micActive: true };
const allOn = { mic: true, fullscreen: true, capture: true };

describe("BusyTracker", () => {
  it("is not busy initially", () => {
    expect(new BusyTracker().isBusy(0)).toBe(false);
  });

  it("becomes busy on mic and reports reason", () => {
    const t = new BusyTracker();
    t.update(onCall, allOn, 1000);
    expect(t.isBusy(1000)).toBe(true);
    expect(t.reason()).toBe("call");
  });

  it("stays busy during the grace period after the signal clears", () => {
    const t = new BusyTracker();
    t.update(onCall, allOn, 0);
    t.update(idle, allOn, 2000);
    expect(t.isBusy(2000)).toBe(true);
    expect(t.isBusy(BUSY_GRACE_MS - 1)).toBe(true);
    expect(t.isBusy(BUSY_GRACE_MS + 1)).toBe(false);
    expect(t.reason()).toBe(null);
  });

  it("ignores disabled signals", () => {
    const t = new BusyTracker();
    t.update(onCall, { mic: false, fullscreen: true, capture: true }, 0);
    expect(t.isBusy(0)).toBe(false);
  });

  it("prioritizes call > capture > fullscreen for the reason label", () => {
    const t = new BusyTracker();
    t.update(
      { micActive: true, fullscreenApp: "TV", displayCaptured: true },
      allOn,
      0,
    );
    expect(t.reason()).toBe("call");
  });
});
