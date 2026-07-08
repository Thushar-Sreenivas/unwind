import NumberFlow, { NumberFlowGroup } from "@number-flow/react";
import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { defaultSettings, Settings, SoundType } from "../../types/settings";
import { BREAK_COPY, pick } from "./break/copy";
import {
  pillMotion,
  riseIn,
  slowFade,
  spring,
  staggerChildren,
} from "../lib/motion";
import Scene from "./break/scene";
import type { Variants } from "framer-motion";

// Countdown entrance rides the same rise-in as its siblings, but once
// visible its opacity also tracks `endingSoon` (via the `custom` prop)
// for the final-seconds pulse. Using a dynamic variant instead of an
// explicit `animate` override keeps it participating in the parent's
// staggerChildren entrance.
const countdownVariants: Variants = {
  hidden: riseIn.hidden,
  visible: (custom: { endingSoon: boolean }) => ({
    opacity: custom.endingSoon ? 1 : 0.9,
    y: 0,
    transition: spring,
  }),
};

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

  const [snoozesRemaining, setSnoozesRemaining] = useState<number | null>(null);

  useEffect(() => {
    ipcRenderer.invokeGetSnoozesRemaining().then(setSnoozesRemaining);
  }, []);

  const [escArmed, setEscArmed] = useState(false);
  const escTimerRef = useRef<NodeJS.Timeout | null>(null);
  const escArmedRef = useRef(false);

  useEffect(() => {
    ipcRenderer.onEscapePressed(() => {
      if (escArmedRef.current) {
        ipcRenderer.invokeBreakSkip();
        return;
      }
      escArmedRef.current = true;
      setEscArmed(true);
      if (escTimerRef.current) clearTimeout(escTimerRef.current);
      escTimerRef.current = setTimeout(() => {
        escArmedRef.current = false;
        setEscArmed(false);
      }, 2000);
    });

    return () => {
      if (escTimerRef.current) clearTimeout(escTimerRef.current);
    };
  }, []);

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

  const mins = Math.floor((secondsLeft ?? settings.breakLengthSeconds) / 60);
  const secs = (secondsLeft ?? settings.breakLengthSeconds) % 60;
  const endingSoon = secondsLeft !== null && secondsLeft <= 5;

  return (
    <div className="relative h-full w-full overflow-hidden text-white">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: closing ? 0 : 1 }}
        transition={slowFade}
        className="absolute inset-0"
      >
        <Scene
          style={settings.backgroundStyle}
          seed={seed}
          themeId={settings.theme}
        />
      </motion.div>

      <motion.div
        className="relative flex h-full flex-col items-center justify-between py-10"
        variants={staggerChildren(0.3)}
        initial="hidden"
        animate={closing ? "hidden" : "visible"}
      >
        <motion.div
          variants={riseIn}
          className="flex items-center gap-2 rounded-full bg-white/10 px-4 py-1.5 text-sm text-white/70 tabular backdrop-blur-md"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <circle
              cx="7"
              cy="7"
              r="6"
              stroke="currentColor"
              strokeWidth="1.2"
            />
            <path
              d="M7 4v3l2 1.5"
              stroke="currentColor"
              strokeWidth="1.2"
              strokeLinecap="round"
            />
          </svg>
          {clock}
        </motion.div>

        <div className="flex flex-col items-center px-8 text-center">
          <motion.h1
            variants={riseIn}
            className="font-rounded text-6xl font-semibold tracking-tight text-white/95"
          >
            {copy.headline}
          </motion.h1>
          <motion.p
            variants={riseIn}
            className="mt-5 max-w-xl text-xl text-white/70"
          >
            {copy.sub}
          </motion.p>
          <motion.div
            variants={riseIn}
            className="mt-10 h-px w-24 bg-white/25"
          />
          <motion.div
            variants={countdownVariants}
            custom={{ endingSoon }}
            className="relative mt-8 text-7xl font-light tabular"
          >
            <div
              className="absolute inset-0 -z-10 rounded-full"
              style={{
                background:
                  "radial-gradient(ellipse, rgba(255,255,255,0.14), transparent 70%)",
                filter: "blur(30px)",
                transform: "scale(1.6)",
                animation: "unwind-breathe 4s ease-in-out infinite",
              }}
            />
            <NumberFlowGroup>
              <NumberFlow
                value={mins}
                format={{ minimumIntegerDigits: 2 }}
                trend={-1}
              />
              <span className="mx-0.5 text-white/60">:</span>
              <NumberFlow
                value={secs}
                format={{ minimumIntegerDigits: 2 }}
                trend={-1}
              />
            </NumberFlowGroup>
          </motion.div>
        </div>

        <motion.div
          variants={riseIn}
          className="flex flex-col items-center gap-3"
        >
          <AnimatePresence>
            {escArmed && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                transition={spring}
                className="rounded-full bg-white/15 px-4 py-1.5 text-xs text-white/80 backdrop-blur-md"
              >
                Press Esc again to skip
              </motion.div>
            )}
          </AnimatePresence>
          <div className="flex gap-3">
            <motion.button
              {...pillMotion}
              onClick={handleSkip}
              className="flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-6 py-2.5 text-sm text-white/70 backdrop-blur-md transition-colors hover:bg-white/20 hover:text-white/95 focus-visible:outline-2 focus-visible:outline-[var(--unwind-apricot)]"
            >
              <span aria-hidden>≫</span> Skip break
            </motion.button>
            <motion.button
              {...pillMotion}
              onClick={handleLock}
              className="flex items-center gap-2 rounded-full border border-white/10 bg-white/10 px-6 py-2.5 text-sm text-white/70 backdrop-blur-md transition-colors hover:bg-white/20 hover:text-white/95 focus-visible:outline-2 focus-visible:outline-[var(--unwind-apricot)]"
            >
              <span aria-hidden>🔒</span> Lock screen
            </motion.button>
          </div>
          <div className="flex flex-col items-center gap-1 text-xs text-white/40">
            {snoozesRemaining !== null && (
              <span>{snoozesRemaining} snoozes available</span>
            )}
            <span>
              Press{" "}
              <kbd className="rounded-md border border-white/20 bg-white/10 px-1.5 py-0.5 font-sans text-[10px] text-white/60">
                Esc
              </kbd>{" "}
              twice to skip
            </span>
          </div>
        </motion.div>
      </motion.div>
    </div>
  );
}
