import NumberFlow from "@number-flow/react";
import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { PRE_BREAK_LEAD_SECONDS } from "../../types/settings";
import { spring } from "../lib/motion";

export default function CursorCountdown() {
  const [secondsLeft, setSecondsLeft] = useState(PRE_BREAK_LEAD_SECONDS);

  useEffect(() => {
    const interval = setInterval(
      () => setSecondsLeft((s) => Math.max(s - 1, 0)),
      1000,
    );
    return () => clearInterval(interval);
  }, []);

  return (
    <motion.div
      className="flex h-full items-center"
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={spring}
    >
      <div
        className="flex items-center gap-2 rounded-full border border-white/10 px-3 py-1.5 text-xs text-white/90 shadow-lg"
        style={{
          background: "rgba(20, 12, 28, 0.85)",
          backdropFilter: "blur(12px)",
        }}
      >
        <span
          className="flex h-5 w-5 items-center justify-center rounded-full text-[10px]"
          style={{
            background:
              "linear-gradient(135deg, var(--unwind-apricot), var(--unwind-rose))",
          }}
          aria-hidden
        >
          🌿
        </span>
        <span className="whitespace-nowrap">
          Starting break in{" "}
          <NumberFlow value={secondsLeft} trend={-1} className="tabular" />
        </span>
      </div>
    </motion.div>
  );
}
