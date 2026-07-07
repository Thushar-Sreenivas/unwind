import { describe, expect, it } from "vitest";
import { SNOOZE_LIMIT, SnoozeCycle } from "./snooze";

describe("SnoozeCycle", () => {
  it("allows exactly 3 snoozes then locks", () => {
    const c = new SnoozeCycle();
    expect(c.remaining()).toBe(3);
    c.snooze();
    c.snooze();
    expect(c.canSnooze()).toBe(true);
    c.snooze();
    expect(c.remaining()).toBe(0);
    expect(c.canSnooze()).toBe(false);
    expect(() => c.snooze()).toThrow();
  });

  it("reset restores the full allowance", () => {
    const c = new SnoozeCycle();
    c.snooze();
    c.reset();
    expect(c.remaining()).toBe(SNOOZE_LIMIT);
  });
});
