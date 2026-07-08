import NumberFlow from "@number-flow/react";
import { AnimatePresence, motion } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  PRE_BREAK_LEAD_SECONDS,
  SNOOZE_OPTIONS_MINUTES,
} from "../../types/settings";
import { pick, WIDGET_LINES } from "./break/copy";
import { pillMotion, spring } from "../lib/motion";

export default function Widget() {
  const [secondsLeft, setSecondsLeft] = useState(PRE_BREAK_LEAD_SECONDS);
  const [snoozesRemaining, setSnoozesRemaining] = useState<number | null>(null);
  const [leaving, setLeaving] = useState(false);
  const leavingRef = useRef(false);
  const [snoozed, setSnoozed] = useState<number | null>(null);
  const line = useMemo(() => pick(WIDGET_LINES, Date.now()), []);

  useEffect(() => {
    ipcRenderer.invokeGetSnoozesRemaining().then(setSnoozesRemaining);
  }, []);

  // Guards begin()/snooze() against firing more than once: the countdown
  // effect below keeps ticking (and re-checking secondsLeft <= 0) until this
  // window actually closes, which itself depends on an async round-trip
  // through the main process. leavingRef flips synchronously on the first
  // call, before the async invoke even resolves, so any later tick or click
  // sees it's already leaving and no-ops.
  const begin = useCallback(() => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    setLeaving(true);
    ipcRenderer.invokeBreakLaunch();
  }, []);

  useEffect(() => {
    const interval = setInterval(() => {
      setSecondsLeft((s) => (leavingRef.current ? s : s - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (secondsLeft <= 0) begin();
  }, [secondsLeft, begin]);

  const snooze = useCallback((minutes: number) => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    setLeaving(true);
    ipcRenderer.invokeBreakSnooze(minutes);
  }, []);

  useEffect(() => {
    if (snoozed === null) return;
    const t = setTimeout(() => snooze(snoozed), 350);
    return () => clearTimeout(t);
  }, [snoozed, snooze]);

  if (snoozesRemaining === null) return null;
  const canSnooze = snoozesRemaining > 0;

  return (
    <motion.div
      className="m-2 overflow-hidden rounded-2xl border border-white/10 p-4 text-white shadow-2xl"
      style={{
        background: "rgba(20, 12, 28, 0.75)",
        backdropFilter: "blur(20px)",
      }}
      initial={{ opacity: 0, y: -16 }}
      animate={{ opacity: leaving ? 0 : 1, y: leaving ? -16 : 0 }}
      transition={spring}
    >
      <div className="flex items-center gap-3">
        <div
          className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-full"
          style={{
            background:
              "linear-gradient(135deg, var(--unwind-apricot), var(--unwind-rose))",
          }}
        >
          <motion.div
            className="h-3.5 w-0.5 origin-bottom rounded-full bg-white/90"
            style={{ y: -3 }}
            animate={{ rotate: 360 }}
            transition={{
              duration: PRE_BREAK_LEAD_SECONDS,
              ease: "linear",
            }}
          />
        </div>
        <div className="min-w-0">
          <div className="font-rounded text-xl font-semibold tabular">
            <NumberFlow
              value={Math.max(secondsLeft, 0)}
              format={{ minimumIntegerDigits: 2 }}
              trend={-1}
              prefix="0:"
            />
          </div>
          <div className="truncate text-sm text-white/60">{line}</div>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <motion.button
          {...pillMotion}
          onClick={begin}
          className="rounded-full px-4 py-1.5 text-sm font-medium text-[#1c1022]"
          style={{ background: "var(--unwind-apricot)" }}
        >
          Start this break now
        </motion.button>
        {SNOOZE_OPTIONS_MINUTES.map((m) => (
          <motion.button
            key={m}
            {...pillMotion}
            disabled={!canSnooze}
            onClick={() => setSnoozed(m)}
            className="rounded-full border border-white/10 bg-white/10 px-3 py-1.5 text-sm text-white/70 transition-colors hover:bg-white/20 disabled:opacity-35"
          >
            <AnimatePresence mode="wait" initial={false}>
              {snoozed === m ? (
                <motion.span
                  key="check"
                  initial={{ scale: 0.5, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={spring}
                >
                  ✓
                </motion.span>
              ) : (
                <motion.span key="label">+{m}m</motion.span>
              )}
            </AnimatePresence>
          </motion.button>
        ))}
      </div>
      {!canSnooze && (
        <div className="mt-2 text-xs text-white/45">
          Snoozes used — break starts soon
        </div>
      )}
    </motion.div>
  );
}
