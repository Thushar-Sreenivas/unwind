import { describe, expect, it } from "vitest";
import { migrations } from "./migrations";
import {
  BackgroundStyle,
  defaultSettings,
  HookMode,
  SoundType,
} from "../../types/settings";

const v3 = migrations.find((m) => m.version === 3)!;

describe("v3 unwind migration", () => {
  it("exists", () => {
    expect(v3).toBeDefined();
  });

  it("resets to unwind defaults but carries user prefs", () => {
    const old = {
      autoLaunch: false,
      breaksEnabled: false,
      breakSoundVolume: 0.5,
      soundType: "GONG",
      breakFrequencySeconds: 28 * 60,
      workingHoursEnabled: true,
      notificationType: "POPUP",
      breakTitle: "Time for a break.",
    };
    const migrated = v3.migrate(old);
    expect(migrated.autoLaunch).toBe(false);
    expect(migrated.breaksEnabled).toBe(false);
    expect(migrated.breakSoundVolume).toBe(0.5);
    expect(migrated.soundType).toBe(SoundType.Chime);
    expect(migrated.breakFrequencySeconds).toBe(1200);
    expect(migrated.breakLengthSeconds).toBe(20);
    expect(migrated.backgroundStyle).toBe(BackgroundStyle.Gradient);
    expect(migrated.hookMode).toBe(HookMode.Shortcut);
    expect(migrated.hookCommand).toBe("");
    expect("workingHoursEnabled" in migrated).toBe(false);
    expect("notificationType" in migrated).toBe(false);
    expect("breakTitle" in migrated).toBe(false);
  });

  it("maps old sound types", () => {
    expect(v3.migrate({ soundType: "NONE" }).soundType).toBe(SoundType.None);
    expect(v3.migrate({ soundType: "BLOOP" }).soundType).toBe(SoundType.Wood);
    expect(v3.migrate({ soundType: "BLIP" }).soundType).toBe(SoundType.Tide);
    expect(v3.migrate({ soundType: "SCIFI" }).soundType).toBe(SoundType.Chime);
    expect(v3.migrate({}).soundType).toBe(defaultSettings.soundType);
  });
});
