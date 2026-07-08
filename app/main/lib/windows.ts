import { app, BrowserWindow, screen } from "electron";
import log from "electron-log";
import path from "path";
import { BackgroundStyle } from "../../types/settings";
import { endPopupBreak } from "./breaks";
import { getSettings } from "./store";

let settingsWindow: BrowserWindow | null = null;
let soundsWindow: BrowserWindow | null = null;
let widgetWindow: BrowserWindow | null = null;
let breakWindows: BrowserWindow[] = [];

const WIDGET_WIDTH = 380;
const WIDGET_HEIGHT = 150;
const WIDGET_MARGIN = 16;

const getBrowserWindowUrl = (
  page: "settings" | "sounds" | "break" | "widget",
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
    width: 640,
    minWidth: 640,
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
