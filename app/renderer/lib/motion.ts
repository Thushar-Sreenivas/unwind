import type { Transition, Variants } from "framer-motion";

/** The one shared spring — every interactive surface uses this. */
export const spring: Transition = {
  type: "spring",
  stiffness: 260,
  damping: 26,
};

/** Slow calm fade for scene/background layers. */
export const slowFade: Transition = { duration: 0.6, ease: "easeOut" };

/** Bouncier variant of the shared spring (lower damping) — used for the
 * reminder pill's pop-in/out, which wants more overshoot than the shared
 * spring's damping:26. */
export const springBouncy: Transition = {
  type: "spring",
  stiffness: 260,
  damping: 20,
};

/** Container variants: stagger children top-to-bottom. */
export const staggerChildren = (delayChildren = 0.2): Variants => ({
  hidden: {},
  visible: { transition: { staggerChildren: 0.08, delayChildren } },
});

/** Item variants: rise up 8px + fade, on the shared spring. */
export const riseIn: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: { opacity: 1, y: 0, transition: spring },
};

/** Press/hover props for glass pill buttons. */
export const pillMotion = {
  whileHover: { y: -1 },
  whileTap: { scale: 0.97 },
  transition: spring,
} as const;
