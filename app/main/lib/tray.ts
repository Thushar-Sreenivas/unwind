import { app, dialog, Menu, Tray } from "electron";
import log from "electron-log";
import moment from "moment";
import path from "path";
import packageJson from "../../../package.json";
import {
  checkIdle,
  checkInWorkingHours,
  getBreakTime,
  getPauseReason,
  isHavingBreak,
  snoozeBreak,
  startBreakNow,
} from "./breaks";
import { BusyReason } from "./busy-state";
import {
  getDisableEndTime,
  getSettings,
  setDisableEndTime,
  setSettings,
} from "./store";
import { closeBreakWindows, createSettingsWindow } from "./windows";
import { SNOOZE_OPTIONS_MINUTES } from "../../types/settings";

let tray: Tray;
let lastMinsLeft = 0;

const rootPath = path.dirname(app.getPath("exe"));
const resourcesPath = path.resolve(rootPath, "..", "Resources");

function checkDisableTimeout() {
  const disableEndTime = getDisableEndTime();

  if (disableEndTime && Date.now() >= disableEndTime) {
    setDisableEndTime(null);
    const settings = getSettings();
    setSettings({ ...settings, breaksEnabled: true });
    buildTray();
  }
}

function getDisableTimeRemaining(): string {
  const disableEndTime = getDisableEndTime();
  if (!disableEndTime) {
    return "";
  }

  const remainingMs = disableEndTime - Date.now();
  const remainingMinutes = Math.floor(remainingMs / 60000);
  const remainingHours = Math.floor(remainingMinutes / 60);
  const remainingDisplayMinutes = remainingMinutes % 60;

  if (remainingMinutes < 1) {
    return "<1m";
  } else if (remainingHours > 0) {
    return `${remainingHours}h ${remainingDisplayMinutes}m`;
  } else {
    return `${remainingMinutes}m`;
  }
}

function formatCompactDuration(seconds: number): string {
  if (seconds < 60) {
    return "<1m";
  }

  const totalMinutes = Math.floor(seconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;

  if (hours > 0) {
    return minutes > 0 ? `${hours}h${minutes}m` : `${hours}h`;
  }

  return `${totalMinutes}m`;
}

function getTrayTitle(): string | null {
  const settings = getSettings();

  if (!settings.breaksEnabled) return null;
  if (!checkInWorkingHours()) return null;
  if (isHavingBreak()) return null;

  const breakTime = getBreakTime();

  if (breakTime === null) return null;

  const secondsLeft = Math.max(breakTime.diff(moment(), "seconds"), 0);
  return ` ${formatCompactDuration(secondsLeft)}`;
}

export function buildTray(): void {
  if (!tray) {
    const imgPath =
      process.env.NODE_ENV === "development"
        ? "resources/tray/tray-iconTemplate.png"
        : path.join(resourcesPath, "tray", "tray-iconTemplate.png");

    tray = new Tray(imgPath);
  }

  let settings = getSettings();
  const breaksEnabled = settings.breaksEnabled;

  const trayTitle = getTrayTitle();
  tray.setTitle(trayTitle ?? "", { fontType: "monospacedDigit" });

  const setBreaksEnabled = (breaksEnabled: boolean): void => {
    if (breaksEnabled) {
      log.info("Enabled breaks");
      setDisableEndTime(null);
    } else if (isHavingBreak()) {
      closeBreakWindows();
    }

    settings = getSettings();
    setSettings({ ...settings, breaksEnabled });
    buildTray();
  };

  const disableIndefinitely = (): void => {
    log.info("Disabled breaks indefinitely");
    setBreaksEnabled(false);
  };

  const togglePostureReminder = (): void => {
    settings = getSettings();
    setSettings({
      ...settings,
      postureReminder: {
        ...settings.postureReminder,
        enabled: !settings.postureReminder.enabled,
      },
    });
    buildTray();
  };

  const toggleBlinkReminder = (): void => {
    settings = getSettings();
    setSettings({
      ...settings,
      blinkReminder: {
        ...settings.blinkReminder,
        enabled: !settings.blinkReminder.enabled,
      },
    });
    buildTray();
  };

  const disableBreaksFor = (duration: number): void => {
    const minutes = Math.floor(duration / 60000);
    const hours = Math.floor(minutes / 60);
    const displayMinutes = minutes % 60;

    if (hours > 0) {
      log.info(`Disabled breaks for ${hours}h${displayMinutes}m`);
    } else {
      log.info(`Disabled breaks for ${minutes}m`);
    }

    setBreaksEnabled(false);
    const endTime = Date.now() + duration;
    setDisableEndTime(endTime);
    buildTray();
  };

  const createAboutWindow = (): void => {
    dialog.showMessageBox({
      title: "About",
      type: "info",
      message: `Unwind`,
      detail: `Take twenty seconds, every twenty minutes.\n\nBuild: ${packageJson.version}`,
    });
  };

  const quit = (): void => {
    setTimeout(() => {
      app.exit(0);
    });
  };

  const breakTime = getBreakTime();
  const inWorkingHours = checkInWorkingHours();
  const idle = checkIdle();
  const havingBreak = isHavingBreak();
  const minsLeft = breakTime?.diff(moment(), "minutes");

  let nextBreak = "";

  if (minsLeft !== undefined) {
    if (minsLeft > 1) {
      nextBreak = `Next break in ${minsLeft} minutes`;
    } else if (minsLeft === 1) {
      nextBreak = `Next break in 1 minute`;
    } else {
      nextBreak = `Next break in less than a minute`;
    }
  }

  const disableEndTime = getDisableEndTime();
  const pauseReason = getPauseReason();
  const pauseLabels: Record<BusyReason, string> = {
    call: "Paused — on a call",
    fullscreen: "Paused — fullscreen app",
    capture: "Paused — screen is being shared",
  };

  const contextMenu = Menu.buildFromTemplate([
    {
      label: pauseReason ? pauseLabels[pauseReason] : "",
      visible: pauseReason !== null,
      enabled: false,
    },
    {
      label: nextBreak,
      visible:
        breakTime !== null &&
        inWorkingHours &&
        settings.breaksEnabled &&
        !havingBreak,
      enabled: false,
    },
    {
      label: `Disabled for ${getDisableTimeRemaining()}`,
      visible: disableEndTime !== null && !breaksEnabled,
      enabled: false,
    },
    {
      label: `Idle`,
      visible: idle,
      enabled: false,
    },
    { type: "separator" },
    {
      label: "Resume",
      click: setBreaksEnabled.bind(null, true),
      visible: !breaksEnabled,
    },
    {
      label: "Pause...",
      submenu: [
        { label: "1 hour", click: () => disableBreaksFor(60 * 60 * 1000) },
        {
          label: "Until tomorrow",
          click: () => {
            const now = new Date();
            const endOfDay = new Date(
              now.getFullYear(),
              now.getMonth(),
              now.getDate(),
              23,
              59,
              59,
            );
            disableBreaksFor(endOfDay.getTime() - now.getTime());
          },
        },
        { label: "Indefinitely", click: disableIndefinitely },
      ],
      visible: breaksEnabled,
    },
    {
      label: "Start break now",
      visible: breakTime !== null && inWorkingHours && !havingBreak,
      click: () => {
        log.info("Start break now selected");
        startBreakNow();
      },
    },
    {
      label: "Snooze next break",
      enabled: breakTime !== null && inWorkingHours && !havingBreak,
      submenu: SNOOZE_OPTIONS_MINUTES.map((minutes) => ({
        label: `+${minutes} minute${minutes === 1 ? "" : "s"}`,
        click: () => snoozeBreak(minutes),
      })),
    },
    { type: "separator" },
    {
      label: "Posture reminders",
      type: "checkbox",
      checked: settings.postureReminder.enabled,
      click: togglePostureReminder,
    },
    {
      label: "Blink reminders",
      type: "checkbox",
      checked: settings.blinkReminder.enabled,
      click: toggleBlinkReminder,
    },
    { type: "separator" },
    { label: "Settings...", click: createSettingsWindow },
    { label: "About...", click: createAboutWindow },
    { label: "Quit", click: quit },
  ]);

  tray.setContextMenu(contextMenu);
}

export function initTray(): void {
  buildTray();
  let lastDisableText = getDisableTimeRemaining();
  let lastTrayTitle = getTrayTitle();

  setInterval(() => {
    checkDisableTimeout();

    const currentDisableText = getDisableTimeRemaining();
    if (currentDisableText !== lastDisableText) {
      buildTray();
      lastDisableText = currentDisableText;
    }

    const currentTrayTitle = getTrayTitle();
    if (currentTrayTitle !== lastTrayTitle) {
      buildTray();
      lastTrayTitle = currentTrayTitle;
    }

    const breakTime = getBreakTime();
    if (breakTime === null) {
      return;
    }

    const minsLeft = breakTime.diff(moment(), "minutes");
    if (minsLeft !== lastMinsLeft) {
      buildTray();
      lastMinsLeft = minsLeft;
    }
  }, 5000);
}
