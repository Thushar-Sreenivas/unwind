import { BrowserWindow, ipcMain, IpcMainInvokeEvent } from "electron";
import log from "electron-log";
import { IpcChannel } from "../../types/ipc";
import { Settings, SoundType } from "../../types/settings";
import {
  completeBreakTracking,
  getBreakLengthSeconds,
  getSnoozesRemaining,
  getTimeSinceLastBreak,
  launchBreakNow,
  skipBreak,
  snoozeBreak,
  startBreakTracking,
  wasStartedFromTray,
} from "./breaks";
import { lockScreen } from "./commands";
import {
  getSettings,
  setSettings,
  getAppInitialized,
  setAppInitialized,
} from "./store";
import { buildTray } from "./tray";
import { getWindows } from "./windows";

export function sendIpc(channel: IpcChannel, ...args: unknown[]): void {
  const windows: BrowserWindow[] = getWindows();

  log.info(`Send event ${channel}`, args);

  for (const window of windows) {
    if (!window) {
      continue;
    }

    window.webContents.send(channel, ...args);
  }
}

ipcMain.handle(IpcChannel.BreakLaunch, (): void => {
  log.info(IpcChannel.BreakLaunch);
  launchBreakNow();
});

ipcMain.handle(
  IpcChannel.BreakSnooze,
  (_event: IpcMainInvokeEvent, minutes: number): void => {
    log.info(IpcChannel.BreakSnooze, minutes);
    if (getSnoozesRemaining() > 0) {
      snoozeBreak(minutes);
    }
  },
);

ipcMain.handle(IpcChannel.BreakSkip, (): void => {
  log.info(IpcChannel.BreakSkip);
  skipBreak();
  sendIpc(IpcChannel.BreakEnd); // closes takeover windows via their close animation
});

ipcMain.handle(IpcChannel.LockScreen, (): void => {
  log.info(IpcChannel.LockScreen);
  lockScreen();
});

ipcMain.handle(IpcChannel.SnoozesRemainingGet, (): number => {
  return getSnoozesRemaining();
});

ipcMain.handle(IpcChannel.BreakStart, (): void => {
  log.info(IpcChannel.BreakStart);
  startBreakTracking();
  // Send break end time so all windows sync their progress to the same timeline
  const breakLengthMs = getBreakLengthSeconds() * 1000;
  const breakEndTime = Date.now() + breakLengthMs;
  sendIpc(IpcChannel.BreakStart, breakEndTime);
});

ipcMain.handle(IpcChannel.BreakEnd, (): void => {
  log.info(IpcChannel.BreakEnd);
  sendIpc(IpcChannel.BreakEnd);
});

ipcMain.handle(
  IpcChannel.SoundStartPlay,
  (event: IpcMainInvokeEvent, type: SoundType, volume: number = 1): void => {
    sendIpc(IpcChannel.SoundStartPlay, type, volume);
  },
);

ipcMain.handle(
  IpcChannel.SoundEndPlay,
  (event: IpcMainInvokeEvent, type: SoundType, volume: number = 1): void => {
    sendIpc(IpcChannel.SoundEndPlay, type, volume);
  },
);

ipcMain.handle(IpcChannel.SettingsGet, (): Settings => {
  log.info(IpcChannel.SettingsGet);
  return getSettings();
});

ipcMain.handle(
  IpcChannel.SettingsSet,
  (_event: IpcMainInvokeEvent, settings: Settings): void => {
    log.info(IpcChannel.SettingsSet);
    setSettings(settings);
    buildTray();
  },
);

ipcMain.handle(IpcChannel.BreakLengthGet, (): number => {
  log.info(IpcChannel.BreakLengthGet);
  return getBreakLengthSeconds();
});

ipcMain.handle(IpcChannel.TimeSinceLastBreakGet, (): number | null => {
  log.info(IpcChannel.TimeSinceLastBreakGet);
  return getTimeSinceLastBreak();
});

ipcMain.handle(
  IpcChannel.BreakTrackingComplete,
  (event: IpcMainInvokeEvent, breakDurationMs: number): void => {
    log.info(IpcChannel.BreakTrackingComplete, breakDurationMs);
    completeBreakTracking(breakDurationMs);
  },
);

ipcMain.handle(IpcChannel.WasStartedFromTrayGet, (): boolean => {
  log.info(IpcChannel.WasStartedFromTrayGet);
  return wasStartedFromTray();
});

ipcMain.handle(IpcChannel.AppInitializedGet, (): boolean => {
  log.info(IpcChannel.AppInitializedGet);
  return getAppInitialized();
});

ipcMain.handle(IpcChannel.AppInitializedSet, (): void => {
  log.info(IpcChannel.AppInitializedSet);
  setAppInitialized();
});
