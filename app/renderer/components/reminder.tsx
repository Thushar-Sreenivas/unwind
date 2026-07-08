import { motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { springBouncy } from "../lib/motion";

const REMINDERS = {
  posture: {
    caption: "Sit up straight",
    gradient:
      "linear-gradient(160deg, var(--unwind-rose), var(--unwind-violet))",
  },
  blink: {
    caption: "Blink slowly",
    gradient:
      "linear-gradient(160deg, var(--unwind-amber), var(--unwind-rose))",
  },
} as const;

function PostureIcon() {
  return (
    <motion.svg
      width="26"
      height="26"
      viewBox="0 0 24 24"
      fill="none"
      stroke="var(--unwind-ink)"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      initial={{ y: 3 }}
      animate={{ y: [3, -2, 3] }}
      transition={{ duration: 2.4, repeat: 1, ease: "easeInOut" }}
    >
      <path d="M12 19V5" />
      <path d="M5 12l7-7 7 7" />
    </motion.svg>
  );
}

function BlinkIcon() {
  return (
    <motion.svg
      width="26"
      height="26"
      viewBox="0 0 24 24"
      fill="none"
      stroke="var(--unwind-ink)"
      strokeWidth="2.2"
      strokeLinecap="round"
    >
      <motion.path
        d="M4 13c2.5 3 5.2 4.5 8 4.5s5.5-1.5 8-4.5"
        animate={{ scaleY: [1, 0.2, 1, 0.2, 1] }}
        transition={{ duration: 2.8, times: [0, 0.2, 0.4, 0.6, 0.8] }}
        style={{ originY: "13px" }}
      />
    </motion.svg>
  );
}

export default function Reminder() {
  const type = useMemo(() => {
    const t = new URLSearchParams(window.location.search).get("type");
    return t === "blink" ? "blink" : "posture";
  }, []);
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setLeaving(true), 5800);
    return () => clearTimeout(t);
  }, []);

  const { caption, gradient } = REMINDERS[type];

  return (
    <motion.div
      className="m-2 flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-white/15 py-5 shadow-2xl"
      style={{ background: gradient }}
      initial={{ opacity: 0, scale: 0.85, y: 8 }}
      animate={
        leaving
          ? { opacity: 0, scale: 0.95, y: 4 }
          : { opacity: 1, scale: 1, y: 0 }
      }
      transition={springBouncy}
    >
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-white/90 shadow-md">
        {type === "posture" ? <PostureIcon /> : <BlinkIcon />}
      </div>
      <span className="font-rounded text-sm font-semibold text-white drop-shadow">
        {caption}
      </span>
    </motion.div>
  );
}
