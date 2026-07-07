export const SNOOZE_LIMIT = 3;

export class SnoozeCycle {
  private used = 0;

  canSnooze(): boolean {
    return this.used < SNOOZE_LIMIT;
  }

  remaining(): number {
    return SNOOZE_LIMIT - this.used;
  }

  snooze(): void {
    if (!this.canSnooze()) {
      throw new Error("Snooze limit reached for this cycle");
    }
    this.used++;
  }

  reset(): void {
    this.used = 0;
  }
}
