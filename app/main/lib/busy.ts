import { ChildProcess, spawn } from "child_process";
import { app } from "electron";
import log from "electron-log";
import path from "path";
import { Settings } from "../../types/settings";
import { BusyReason, BusyTracker, SentinelSample } from "./busy-state";
import { getSettings } from "./store";

const tracker = new BusyTracker();
let child: ChildProcess | null = null;
let restartTimer: NodeJS.Timeout | null = null;

function sentinelPath(): string {
  if (process.env.NODE_ENV === "development") {
    return path.join(
      app.getAppPath(),
      "resources",
      "sentinel",
      "unwind-sentinel",
    );
  }
  return path.join(process.resourcesPath, "sentinel", "unwind-sentinel");
}

function togglesFrom(settings: Settings) {
  return {
    mic: settings.pauseOnMic,
    fullscreen: settings.pauseOnFullscreen,
    capture: settings.pauseOnCapture,
  };
}

function handleLine(line: string): void {
  try {
    const sample = JSON.parse(line) as SentinelSample;
    tracker.update(sample, togglesFrom(getSettings()), Date.now());
  } catch {
    // Garbled line — ignore. Quiet-fail.
  }
}

function startSentinel(): void {
  try {
    child = spawn(sentinelPath(), [], { stdio: ["ignore", "pipe", "ignore"] });
  } catch (err) {
    log.warn(`Sentinel failed to spawn, busy detection disabled: ${err}`);
    return;
  }

  let buffer = "";
  child.stdout?.on("data", (chunk: Buffer) => {
    buffer += chunk.toString();
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    lines.filter(Boolean).forEach(handleLine);
  });

  child.on("error", (err) => {
    log.warn(`Sentinel error: ${err.message}`);
  });

  child.on("exit", (code) => {
    log.warn(`Sentinel exited [code=${code}], restarting in 5s`);
    child = null;
    if (restartTimer) clearTimeout(restartTimer);
    restartTimer = setTimeout(startSentinel, 5000);
  });
}

export function initBusy(): void {
  if (process.platform !== "darwin") return;
  startSentinel();
  app.on("will-quit", () => {
    if (restartTimer) clearTimeout(restartTimer);
    child?.removeAllListeners("exit");
    child?.kill();
  });
}

export function getBusyState(): { busy: boolean; reason: BusyReason | null } {
  return { busy: tracker.isBusy(Date.now()), reason: tracker.reason() };
}
