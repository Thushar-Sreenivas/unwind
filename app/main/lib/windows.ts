import { app, BrowserWindow, screen } from "electron";
import log from "electron-log";
import path from "path";
import { BackgroundStyle } from "../../types/settings";
import { endPopupBreak } from "./breaks";
import type { ReminderType } from "./reminders";
import { getSettings } from "./store";

let settingsWindow: BrowserWindow | null = null;
let soundsWindow: BrowserWindow | null = null;
let widgetWindow: BrowserWindow | null = null;
let breakWindows: BrowserWindow[] = [];
let cursorWindow: BrowserWindow | null = null;
let cursorFollowInterval: NodeJS.Timeout | null = null;
let reminderWindow: BrowserWindow | null = null;

const WIDGET_WIDTH = 380;
const WIDGET_HEIGHT = 150;
const WIDGET_MARGIN = 16;

const CURSOR_WIDTH = 200;
const CURSOR_HEIGHT = 44;
const CURSOR_OFFSET = 24;

const REMINDER_SIZE = { width: 140, height: 150 };
const REMINDER_MARGIN = 24;
const REMINDER_LIFETIME_MS = 6500;

const getBrowserWindowUrl = (
  page: "settings" | "sounds" | "break" | "widget" | "cursor" | "reminder",
  windowId?: number,
): string => {
  const windowParam = windowId !== undefined ? `&windowId=${windowId}` : "";
  if (process.env.NODE_ENV === "development") {
    return `http://localhost:1212/?page=${page}${windowParam}`;
  } else {
    return `file://${path.join(
      __dirname,
      "../../../dist/renderer/index.html",
    )}?page=${page}${windowParam}`;
  }
};

export function getWindows(): BrowserWindow[] {
  const windows = [];
  if (settingsWindow !== null) {
    windows.push(settingsWindow);
  }
  if (soundsWindow !== null) {
    windows.push(soundsWindow);
  }
  if (widgetWindow !== null) {
    windows.push(widgetWindow);
  }
  if (cursorWindow !== null) {
    windows.push(cursorWindow);
  }
  if (reminderWindow !== null) {
    windows.push(reminderWindow);
  }
  windows.push(...breakWindows);
  return windows;
}

export function createSettingsWindow(): void {
  if (settingsWindow) {
    settingsWindow.show();
    return;
  }

  settingsWindow = new BrowserWindow({
    title: "Unwind — Settings",
    show: false,
    width: 760,
    minWidth: 760,
    height: 560,
    minHeight: 560,
    autoHideMenuBar: true,
    webPreferences: {
      devTools: true,
      preload: path.join(__dirname, "../../renderer/preload.js"),
    },
  });

  settingsWindow.loadURL(getBrowserWindowUrl("settings"));

  // Force enable devtools keyboard shortcuts
  settingsWindow.webContents.on("before-input-event", (event, input) => {
    if (
      input.key === "F12" ||
      (input.control && input.shift && input.key === "I")
    ) {
      settingsWindow?.webContents.toggleDevTools();
    }
  });

  settingsWindow.on("ready-to-show", () => {
    if (!settingsWindow) {
      throw new Error('"settingsWindow" is not defined');
    }
    settingsWindow.show();
    settingsWindow.focus();
  });

  settingsWindow.on("closed", () => {
    settingsWindow = null;
  });
}

export function createWidgetWindow(): void {
  if (widgetWindow) return;

  const cursor = screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint(cursor);

  widgetWindow = new BrowserWindow({
    show: false,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    focusable: false,
    skipTaskbar: true,
    x:
      display.workArea.x +
      display.workArea.width -
      WIDGET_WIDTH -
      WIDGET_MARGIN,
    y: display.workArea.y + WIDGET_MARGIN,
    width: WIDGET_WIDTH,
    height: WIDGET_HEIGHT,
    vibrancy: "hud" as const,
    webPreferences: {
      devTools: false,
      preload: path.join(__dirname, "../../renderer/preload.js"),
    },
  });

  widgetWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  widgetWindow.setAlwaysOnTop(true, "screen-saver");
  app.dock?.hide();

  widgetWindow.loadURL(getBrowserWindowUrl("widget"));
  widgetWindow.on("ready-to-show", () => widgetWindow?.showInactive());
  widgetWindow.on("closed", () => {
    widgetWindow = null;
  });
}

export function closeWidgetWindow(): void {
  if (widgetWindow && !widgetWindow.isDestroyed()) {
    widgetWindow.close();
  }
  widgetWindow = null;
}

export function createCursorCountdownWindow(): void {
  if (cursorWindow) return;
  if (!getSettings().cursorCountdown) return;

  const cursor = screen.getCursorScreenPoint();

  cursorWindow = new BrowserWindow({
    show: false,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    focusable: false,
    skipTaskbar: true,
    x: cursor.x + CURSOR_OFFSET,
    y: cursor.y + CURSOR_OFFSET,
    width: CURSOR_WIDTH,
    height: CURSOR_HEIGHT,
    webPreferences: {
      devTools: false,
      preload: path.join(__dirname, "../../renderer/preload.js"),
    },
  });

  cursorWindow.setIgnoreMouseEvents(true, { forward: true });
  cursorWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  cursorWindow.setAlwaysOnTop(true, "screen-saver");

  cursorWindow.loadURL(getBrowserWindowUrl("cursor"));
  cursorWindow.on("ready-to-show", () => cursorWindow?.showInactive());
  cursorWindow.on("closed", () => {
    cursorWindow = null;
    stopCursorFollow();
  });

  // 10Hz window moves; the pill inside the window lerps smoothly via CSS.
  cursorFollowInterval = setInterval(() => {
    if (!cursorWindow || cursorWindow.isDestroyed()) return;
    const point = screen.getCursorScreenPoint();
    cursorWindow.setPosition(
      point.x + CURSOR_OFFSET,
      point.y + CURSOR_OFFSET,
      false,
    );
  }, 100);
}

function stopCursorFollow(): void {
  if (cursorFollowInterval) {
    clearInterval(cursorFollowInterval);
    cursorFollowInterval = null;
  }
}

export function closeCursorCountdownWindow(): void {
  stopCursorFollow();
  if (cursorWindow && !cursorWindow.isDestroyed()) {
    cursorWindow.close();
  }
  cursorWindow = null;
}

export function createSoundsWindow(): void {
  soundsWindow = new BrowserWindow({
    show: false,
    skipTaskbar: true,
    webPreferences: {
      devTools: false,
      preload: path.join(__dirname, "../../renderer/preload.js"),
    },
  });

  soundsWindow.loadURL(getBrowserWindowUrl("sounds"));
}

export function createBreakWindows(): void {
  const settings = getSettings();
  const useVibrancy = settings.backgroundStyle === BackgroundStyle.Blur;

  const displays = screen.getAllDisplays();
  for (let windowIndex = 0; windowIndex < displays.length; windowIndex++) {
    const display = displays[windowIndex];
    const breakWindow = new BrowserWindow({
      show: false,
      frame: false,
      transparent: true,
      hasShadow: false,
      resizable: false,
      focusable: false,
      skipTaskbar: true,
      x: display.bounds.x,
      y: display.bounds.y,
      width: display.bounds.width,
      height: display.bounds.height,
      ...(useVibrancy ? { vibrancy: "hud" as const } : {}),
      webPreferences: {
        devTools: false,
        preload: path.join(__dirname, "../../renderer/preload.js"),
      },
    });

    breakWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
    breakWindow.setAlwaysOnTop(true, "screen-saver");
    breakWindow.setFullScreenable(false);
    breakWindow.moveTop();
    app.dock?.hide();

    breakWindow.loadURL(getBrowserWindowUrl("break", windowIndex));
    breakWindow.on("ready-to-show", () => breakWindow.showInactive());

    breakWindow.webContents.on("before-input-event", (_event, input) => {
      if (input.type === "keyDown" && input.key === "Escape") {
        breakWindow.webContents.send("ESCAPE_PRESSED");
      }
    });

    breakWindow.on("closed", () => {
      app.hide();
      for (const win of breakWindows) {
        if (!win.isDestroyed()) {
          try {
            win.close();
          } catch (err) {
            log.warn(err);
          }
        }
      }
      breakWindows = [];
      endPopupBreak();
    });

    breakWindows.push(breakWindow);
  }
}

export function closeBreakWindows(): void {
  const firstWin = breakWindows[0];
  if (!firstWin) return;
  if (!firstWin.closable) return;

  // The window's `.close` cleanup function will do everything else we need
  firstWin.close();
}

export function createReminderWindow(type: ReminderType): void {
  if (reminderWindow) return; // one at a time

  const settings = getSettings();
  const cursor = screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint(cursor);
  const { workArea } = display;

  const x = settings.reminderPosition.endsWith("left")
    ? workArea.x + REMINDER_MARGIN
    : workArea.x + workArea.width - REMINDER_SIZE.width - REMINDER_MARGIN;
  const y = settings.reminderPosition.startsWith("top")
    ? workArea.y + REMINDER_MARGIN
    : workArea.y + workArea.height - REMINDER_SIZE.height - REMINDER_MARGIN;

  reminderWindow = new BrowserWindow({
    show: false,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    focusable: false,
    skipTaskbar: true,
    x,
    y,
    width: REMINDER_SIZE.width,
    height: REMINDER_SIZE.height,
    webPreferences: {
      devTools: false,
      preload: path.join(__dirname, "../../renderer/preload.js"),
    },
  });

  reminderWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  reminderWindow.setAlwaysOnTop(true, "screen-saver");

  reminderWindow.loadURL(`${getBrowserWindowUrl("reminder")}&type=${type}`);
  reminderWindow.on("ready-to-show", () => reminderWindow?.showInactive());
  reminderWindow.on("closed", () => {
    reminderWindow = null;
  });

  setTimeout(() => {
    if (reminderWindow && !reminderWindow.isDestroyed()) {
      reminderWindow.close();
    }
  }, REMINDER_LIFETIME_MS);
}
