import { PowerMonitor } from "electron";
import log from "electron-log";
import moment from "moment";
import { BreakTime } from "../../types/breaks";
import { IpcChannel } from "../../types/ipc";
import { IDLE_RESET_SECONDS, Settings, SoundType } from "../../types/settings";
import { getBusyState } from "./busy";
import { BusyReason } from "./busy-state";
import { runBreakHook } from "./commands";
import { sendIpc } from "./ipc";
import { SnoozeCycle } from "./snooze";
import { getSettings } from "./store";
import { buildTray } from "./tray";
import {
  closeCursorCountdownWindow,
  closeWidgetWindow,
  createBreakWindows,
  createCursorCountdownWindow,
  createWidgetWindow,
} from "./windows";

const snoozeCycle = new SnoozeCycle();
let pausedRemainingMs: number | null = null;
let pauseReason: BusyReason | null = null;
let widgetOpen = false;

let powerMonitor: PowerMonitor;
let breakTime: BreakTime = null;
let havingBreak = false;
let idleStart: Date | null = null;
let lockStart: Date | null = null;
let lastTick: Date | null = null;
let startedFromTray = false;

let lastCompletedBreakTime: Date | null = new Date();
let currentBreakStartTime: Date | null = null;

export function getBreakTime(): BreakTime {
  return breakTime;
}

export function getBreakLengthSeconds(): number {
  const settings: Settings = getSettings();
  return settings.breakLengthSeconds;
}

export function getTimeSinceLastBreak(): number | null {
  const now = moment();
  const lastBreak = moment(lastCompletedBreakTime);
  return now.diff(lastBreak, "seconds");
}

export function getTimeSinceLastCompletedBreak(): number | null {
  const now = moment();
  const lastBreak = moment(lastCompletedBreakTime);
  return now.diff(lastBreak, "seconds");
}

export function startBreakTracking(): void {
  currentBreakStartTime = new Date();
}

export function resetTimeSinceLastBreak(context: string): void {
  lastCompletedBreakTime = new Date();
  log.info(context);
  buildTray();
}

function markBreakCompleted(context: string): void {
  resetTimeSinceLastBreak(context);
  currentBreakStartTime = null;
  snoozeCycle.reset();
}

export function completeBreakTracking(breakDurationMs: number): void {
  if (!currentBreakStartTime) return;

  const settings = getSettings();
  const requiredDurationMs = settings.breakLengthSeconds * 1000;
  const halfRequiredDuration = requiredDurationMs / 2;

  if (breakDurationMs >= halfRequiredDuration) {
    markBreakCompleted(
      `Break completed [duration=${Math.round(
        breakDurationMs / 1000,
      )}s] [required=${settings.breakLengthSeconds}s]`,
    );
  } else {
    log.info(
      `Break too short [duration=${Math.round(
        breakDurationMs / 1000,
      )}s] [required=${settings.breakLengthSeconds}s]`,
    );
  }

  currentBreakStartTime = null;
}

function getSecondsFromSettings(seconds: number): number {
  return seconds || 1; // can't be 0
}

function getIdleResetSeconds(): number {
  return getSecondsFromSettings(IDLE_RESET_SECONDS);
}

function getBreakSeconds(): number {
  const settings: Settings = getSettings();
  return getSecondsFromSettings(settings.breakFrequencySeconds);
}

export function scheduleNextBreak(): void {
  const settings: Settings = getSettings();

  if (idleStart) {
    idleStart = null;
    snoozeCycle.reset();

    resetTimeSinceLastBreak("Break auto-detected via idle reset");
  }

  const seconds = settings.breakFrequencySeconds;

  breakTime = moment().add(seconds, "seconds");

  log.info(
    `Scheduling next break [seconds=${seconds}] [frequency=${settings.breakFrequencySeconds}] [scheduledFor=${breakTime.format("HH:mm:ss")}]`,
  );

  buildTray();
}

export function endPopupBreak(): void {
  if (currentBreakStartTime) {
    const breakDurationMs = Date.now() - currentBreakStartTime.getTime();
    completeBreakTracking(breakDurationMs);
  }

  log.info("Break ended");
  const existingBreakTime = breakTime;
  const now = moment();
  havingBreak = false;
  startedFromTray = false;

  // If there's no future break scheduled, create a normal break
  if (!existingBreakTime || existingBreakTime <= now) {
    breakTime = null;
    scheduleNextBreak();
  }
  // If there's already a future break scheduled (from snooze/skip), keep it

  buildTray();
}

export function getSnoozesRemaining(): number {
  return snoozeCycle.remaining();
}

export function snoozeBreak(minutes: number): void {
  snoozeCycle.snooze();
  havingBreak = false;
  widgetOpen = false;
  closeWidgetWindow();
  closeCursorCountdownWindow();
  breakTime = moment().add(minutes, "minutes");
  log.info(
    `Break snoozed [minutes=${minutes}] [remaining=${snoozeCycle.remaining()}]`,
  );
  buildTray();
}

export function skipBreak(): void {
  snoozeCycle.reset();
  havingBreak = false;
  widgetOpen = false;
  closeWidgetWindow();
  closeCursorCountdownWindow();
  scheduleNextBreak();
}

function doBreak(): void {
  if (getBusyState().busy) {
    // Defer: hold the break pending; the pause branch in tick() manages it.
    return;
  }
  havingBreak = true;
  widgetOpen = true;
  log.info("Pre-break widget opening");
  createWidgetWindow();
  createCursorCountdownWindow();

  const settings = getSettings();
  if (settings.soundType !== SoundType.None) {
    // Half volume: it's a whisper, not an alarm. The takeover's own start
    // sound (played from break.tsx via invokeStartSound) stays at full
    // volume, so the two cues stay clearly distinct.
    sendIpc(
      IpcChannel.SoundStartPlay,
      settings.soundType,
      settings.breakSoundVolume * 0.5,
    );
  }

  buildTray();
}

export function launchBreakNow(): void {
  widgetOpen = false;
  closeWidgetWindow();
  closeCursorCountdownWindow();
  log.info("Break launching");
  createBreakWindows();
  runBreakHook(getSettings());
  buildTray();
}

export function checkInWorkingHours(): boolean {
  return true;
}

enum IdleState {
  Active = "active",
  Idle = "idle",
  Locked = "locked",
  Unknown = "unknown",
}

export function checkIdle(): boolean {
  const settings: Settings = getSettings();

  const state: IdleState = powerMonitor.getSystemIdleState(
    getIdleResetSeconds(),
  ) as IdleState;

  if (state === IdleState.Locked) {
    if (!lockStart) {
      lockStart = new Date();
      return false;
    } else {
      const lockSeconds = Number(
        ((+new Date() - +lockStart) / 1000).toFixed(0),
      );
      return lockSeconds > getIdleResetSeconds();
    }
  }

  lockStart = null;

  if (!settings.idleResetEnabled) {
    return false;
  }

  return state === IdleState.Idle;
}

export function isHavingBreak(): boolean {
  return havingBreak;
}

function checkShouldHaveBreak(): boolean {
  const settings: Settings = getSettings();
  const inWorkingHours = checkInWorkingHours();
  const idle = checkIdle();

  return !havingBreak && settings.breaksEnabled && inWorkingHours && !idle;
}

function checkBreak(): void {
  const now = moment();

  if (breakTime !== null && now > breakTime) {
    doBreak();
  }
}

export function startBreakNow(): void {
  startedFromTray = true;
  breakTime = moment();
}

export function wasStartedFromTray(): boolean {
  return startedFromTray;
}

function isBreakOnScreen(): boolean {
  return havingBreak && !widgetOpen;
}

export function getPauseReason(): BusyReason | null {
  return pausedRemainingMs !== null ? pauseReason : null;
}

function tick(): void {
  try {
    const shouldHaveBreak = checkShouldHaveBreak();

    const busyState = getBusyState();

    if (busyState.busy && !isBreakOnScreen()) {
      pauseReason = busyState.reason;
      if (widgetOpen) {
        // A call started during the lead-in: withdraw the offer quietly.
        widgetOpen = false;
        havingBreak = false;
        closeWidgetWindow();
        closeCursorCountdownWindow();
        breakTime = moment();
      }
      if (breakTime) {
        if (pausedRemainingMs === null) {
          pausedRemainingMs = Math.max(breakTime.diff(moment()), 0);
          buildTray(); // reflect paused state once
        }
        breakTime = moment().add(pausedRemainingMs, "milliseconds");
      }
      return;
    } else if (pausedRemainingMs !== null) {
      pausedRemainingMs = null;
      pauseReason = null;
      buildTray();
    }

    // This can happen if the computer is put to sleep. In this case, we want
    // to skip the break if the time the computer was unresponsive was greater
    // than the idle reset.
    const secondsSinceLastTick = lastTick
      ? Math.abs(+new Date() - +lastTick) / 1000
      : 0;
    const breakSeconds = getBreakSeconds();
    const lockSeconds = lockStart && Math.abs(+new Date() - +lockStart) / 1000;

    if (lockStart && lockSeconds !== null && lockSeconds > breakSeconds) {
      // The computer has been locked for longer than the break period. In this
      // case, it's not particularly helpful to show an idle reset
      // notification, so unset idle start
      idleStart = null;
      lockStart = null;
    } else if (secondsSinceLastTick > breakSeconds) {
      // The computer has been slept for longer than the break period. In this
      // case, it's not particularly helpful to show an idle reset
      // notification, so just reset the break
      lockStart = null;
      breakTime = null;
    } else if (secondsSinceLastTick > getIdleResetSeconds()) {
      //  If idleStart exists, it means we were idle before the computer slept.
      //  If it doesn't exist, count the computer going unresponsive as the
      //  start of the idle period.
      if (!idleStart) {
        lockStart = null;
        idleStart = lastTick;
      }
      scheduleNextBreak();
    }

    if (!shouldHaveBreak && !havingBreak && breakTime) {
      if (checkIdle()) {
        const idleResetSeconds = getIdleResetSeconds();
        // Calculate when idle actually started by subtracting idle duration
        idleStart = new Date(Date.now() - idleResetSeconds * 1000);
      }
      breakTime = null;
      buildTray();
      return;
    }

    if (shouldHaveBreak && !breakTime) {
      scheduleNextBreak();
      return;
    }

    if (shouldHaveBreak) {
      checkBreak();
    }
  } finally {
    lastTick = new Date();
  }
}

let tickInterval: NodeJS.Timeout;

export function initBreaks(): void {
  powerMonitor = require("electron").powerMonitor;

  const settings: Settings = getSettings();

  if (settings.breaksEnabled) {
    scheduleNextBreak();
  }

  if (tickInterval) {
    clearInterval(tickInterval);
  }

  tickInterval = setInterval(tick, 1000);
}
