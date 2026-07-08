import { beforeEach, describe, expect, it, vi } from "vitest";
import { ReminderScheduler } from "./reminders";

describe("ReminderScheduler", () => {
  let fire: ReturnType<typeof vi.fn<() => void>>;
  let intervalMs: number | null;
  let suppressed: boolean;
  let scheduler: ReminderScheduler;

  beforeEach(() => {
    fire = vi.fn<() => void>();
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
