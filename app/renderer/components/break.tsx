import { motion } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { defaultSettings, Settings, SoundType } from "../../types/settings";
import { BREAK_COPY, pick } from "./break/copy";
import Scene from "./break/scene";

function formatSeconds(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function Break() {
  const [settings, setSettings] = useState<Settings | null>(null);
  const [endTime, setEndTime] = useState<number | null>(null);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [closing, setClosing] = useState(false);
  const [clock, setClock] = useState("");
  const startedRef = useRef(false);
  const endFiredRef = useRef(false);
  const settingsRef = useRef<Settings | null>(null);
  const seed = useMemo(() => Math.floor(Math.random() * 10_000), []);
  const copy = useMemo(() => pick(BREAK_COPY, seed), [seed]);

  const isPrimary = useMemo(() => {
    const windowId = new URLSearchParams(window.location.search).get(
      "windowId",
    );
    return windowId === "0" || windowId === null;
  }, []);

  useEffect(() => {
    const init = async () => {
      let loaded: Settings;
      try {
        loaded = (await ipcRenderer.invokeGetSettings()) as Settings;
      } catch (err) {
        // Settings failed to load — fall back to defaults so the window
        // never gets stuck blank without a working Skip/Lock path.
        console.warn("Failed to load settings for break window:", err);
        loaded = defaultSettings;
      }
      setSettings(loaded);
      // Primary window owns the shared timeline and the start sound.
      if (isPrimary && !startedRef.current) {
        startedRef.current = true;
        if (loaded.soundType !== SoundType.None) {
          ipcRenderer.invokeStartSound(
            loaded.soundType,
            loaded.breakSoundVolume,
          );
        }
        await ipcRenderer.invokeBreakStart();
      }
    };

    ipcRenderer.onBreakStart((breakEndTime: number) =>
      setEndTime(breakEndTime),
    );
    ipcRenderer.onBreakEnd(() => setClosing(true));
    init();
  }, [isPrimary]);

  // Keep a ref in sync with the latest settings so the countdown effect
  // below can read current settings without depending on (and re-arming
  // on) settings state transitions.
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  // Countdown against the shared end time.
  useEffect(() => {
    if (endTime === null) return;
    endFiredRef.current = false;
    const update = () => {
      const left = Math.max(Math.ceil((endTime - Date.now()) / 1000), 0);
      setSecondsLeft(left);
      if (left === 0 && isPrimary && !endFiredRef.current) {
        endFiredRef.current = true;
        const s = settingsRef.current;
        if (s && s.soundType !== SoundType.None) {
          ipcRenderer.invokeEndSound(s.soundType, s.breakSoundVolume);
        }
        ipcRenderer.invokeBreakEnd();
      }
    };
    update();
    const interval = setInterval(update, 250);
    return () => clearInterval(interval);
  }, [endTime, isPrimary]);

  // Wall clock chip.
  useEffect(() => {
    const update = () =>
      setClock(
        new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
      );
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (closing) setTimeout(() => window.close(), 700);
  }, [closing]);

  const handleSkip = useCallback(() => ipcRenderer.invokeBreakSkip(), []);
  const handleLock = useCallback(async () => {
    // Lock counts as taking the break.
    const s = settings;
    if (s) {
      await ipcRenderer.invokeCompleteBreakTracking(
        s.breakLengthSeconds * 1000,
      );
    }
    await ipcRenderer.invokeLockScreen();
    await ipcRenderer.invokeBreakEnd();
  }, [settings]);

  if (settings === null) return null;

  return (
    <div className="relative h-full w-full overflow-hidden text-white">
      <Scene
        style={settings.backgroundStyle}
        seed={seed}
        themeId={settings.theme}
      />

      <motion.div
        className="relative flex h-full flex-col items-center justify-between py-10"
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: closing ? 0 : 1, scale: closing ? 0.98 : 1 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
      >
        <div className="rounded-full bg-white/10 px-4 py-1.5 text-sm text-white/70 tabular backdrop-blur-md">
          {clock}
        </div>

        <div className="flex flex-col items-center text-center px-8">
          <h1 className="font-rounded text-6xl font-semibold tracking-tight text-white/95">
            {copy.headline}
          </h1>
          <p className="mt-5 max-w-xl text-xl text-white/70">{copy.sub}</p>
          <div className="mt-10 h-px w-24 bg-white/25" />
          <div
            className="mt-8 text-7xl font-light text-white/90 tabular"
            style={{ animation: "unwind-breathe 5s ease-in-out infinite" }}
          >
            {formatSeconds(secondsLeft ?? settings.breakLengthSeconds)}
          </div>
        </div>

        <div className="flex gap-3">
          <button
            onClick={handleSkip}
            className="rounded-full bg-white/10 px-6 py-2.5 text-sm text-white/60 backdrop-blur-md transition-colors hover:bg-white/20 hover:text-white/90"
          >
            Skip break
          </button>
          <button
            onClick={handleLock}
            className="rounded-full bg-white/10 px-6 py-2.5 text-sm text-white/60 backdrop-blur-md transition-colors hover:bg-white/20 hover:text-white/90"
          >
            Lock screen
          </button>
        </div>
      </motion.div>
    </div>
  );
}
