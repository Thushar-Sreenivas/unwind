import { motion } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  PRE_BREAK_LEAD_SECONDS,
  SNOOZE_OPTIONS_MINUTES,
} from "../../types/settings";
import { pick, WIDGET_LINES } from "./break/copy";

const RING_SIZE = 44;
const RING_STROKE = 3;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export default function Widget() {
  const [secondsLeft, setSecondsLeft] = useState(PRE_BREAK_LEAD_SECONDS);
  const [snoozesRemaining, setSnoozesRemaining] = useState<number | null>(null);
  const [leaving, setLeaving] = useState(false);
  const leavingRef = useRef(false);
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

  if (snoozesRemaining === null) return null;
  const canSnooze = snoozesRemaining > 0;
  const ringProgress = Math.max(secondsLeft, 0) / PRE_BREAK_LEAD_SECONDS;

  return (
    <motion.div
      className="m-2 rounded-2xl p-4 text-white shadow-2xl"
      style={{
        background: "rgba(28, 16, 34, 0.92)",
        backdropFilter: "blur(20px)",
      }}
      initial={{ opacity: 0, y: -12 }}
      animate={{ opacity: leaving ? 0 : 1, y: leaving ? -12 : 0 }}
      transition={{ duration: 0.35, ease: "easeOut" }}
    >
      <div className="flex items-center gap-3">
        <svg width={RING_SIZE} height={RING_SIZE} className="-rotate-90">
          <circle
            cx={RING_SIZE / 2}
            cy={RING_SIZE / 2}
            r={RING_RADIUS}
            fill="none"
            stroke="rgba(255,255,255,0.15)"
            strokeWidth={RING_STROKE}
          />
          <circle
            cx={RING_SIZE / 2}
            cy={RING_SIZE / 2}
            r={RING_RADIUS}
            fill="none"
            stroke="var(--unwind-apricot)"
            strokeWidth={RING_STROKE}
            strokeLinecap="round"
            strokeDasharray={RING_CIRCUMFERENCE}
            strokeDashoffset={RING_CIRCUMFERENCE * (1 - ringProgress)}
            style={{ transition: "stroke-dashoffset 1s linear" }}
          />
        </svg>
        <div className="min-w-0">
          <div className="font-rounded text-xl font-semibold tabular">
            0:{String(Math.max(secondsLeft, 0)).padStart(2, "0")}
          </div>
          <div className="truncate text-sm text-white/60">{line}</div>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-2">
        <button
          onClick={begin}
          className="rounded-full px-4 py-1.5 text-sm font-medium text-[#1c1022]"
          style={{ background: "var(--unwind-apricot)" }}
        >
          Begin now
        </button>
        {SNOOZE_OPTIONS_MINUTES.map((m) => (
          <button
            key={m}
            disabled={!canSnooze}
            onClick={() => snooze(m)}
            className="rounded-full bg-white/10 px-3 py-1.5 text-sm text-white/70 transition-colors hover:bg-white/20 disabled:opacity-35"
          >
            +{m}m
          </button>
        ))}
        <div
          className="ml-auto flex gap-1"
          title={`${snoozesRemaining} snoozes left`}
        >
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="h-1.5 w-1.5 rounded-full"
              style={{
                background:
                  i < snoozesRemaining
                    ? "var(--unwind-apricot)"
                    : "rgba(255,255,255,0.2)",
              }}
            />
          ))}
        </div>
      </div>
      {!canSnooze && (
        <div className="mt-2 text-xs text-white/45">
          Snoozes used — break starts soon
        </div>
      )}
    </motion.div>
  );
}
