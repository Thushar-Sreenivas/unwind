export enum SoundType {
  None = "NONE",
  Chime = "CHIME",
  Tide = "TIDE",
  Wood = "WOOD",
}

export enum BackgroundStyle {
  Gradient = "GRADIENT",
  Fluid = "FLUID",
  Blur = "BLUR",
  Solid = "SOLID",
}

export enum HookMode {
  Shortcut = "SHORTCUT",
  Shell = "SHELL",
}

export interface Settings {
  autoLaunch: boolean;
  breaksEnabled: boolean;
  breakFrequencySeconds: number;
  breakLengthSeconds: number;
  idleResetEnabled: boolean;
  pauseOnMic: boolean;
  pauseOnFullscreen: boolean;
  pauseOnCapture: boolean;
  backgroundStyle: BackgroundStyle;
  soundType: SoundType;
  breakSoundVolume: number;
  hookMode: HookMode;
  hookCommand: string;
  theme: string;
  cursorCountdown: boolean;
  postureReminder: {
    enabled: boolean;
    intervalMinutes: number;
  };
  blinkReminder: {
    enabled: boolean;
    intervalMinutes: number;
  };
  reminderPosition: "top-left" | "top-right" | "bottom-left" | "bottom-right";
}

// Opinionated constants — deliberately not user-configurable.
export const IDLE_RESET_SECONDS = 300;
export const PRE_BREAK_LEAD_SECONDS = 10;
export const BUSY_GRACE_MS = 30_000;
export const SNOOZE_OPTIONS_MINUTES = [1, 5, 15];

export const defaultSettings: Settings = {
  autoLaunch: true,
  breaksEnabled: true,
  breakFrequencySeconds: 20 * 60,
  breakLengthSeconds: 20,
  idleResetEnabled: true,
  pauseOnMic: true,
  pauseOnFullscreen: true,
  pauseOnCapture: true,
  backgroundStyle: BackgroundStyle.Gradient,
  soundType: SoundType.Chime,
  breakSoundVolume: 0.8,
  hookMode: HookMode.Shortcut,
  hookCommand: "",
  theme: "aurora-dusk",
  cursorCountdown: true,
  postureReminder: { enabled: false, intervalMinutes: 10 },
  blinkReminder: { enabled: false, intervalMinutes: 5 },
  reminderPosition: "top-right",
};
