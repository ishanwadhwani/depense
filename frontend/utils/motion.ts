import type { Transition, Variants } from "framer-motion";

/** Fast start, soft landing. Used for almost every movement in the app. */
export const EASE_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

export const spring: Transition = { type: "spring", stiffness: 420, damping: 34, mass: 0.9 };
export const softSpring: Transition = { type: "spring", stiffness: 260, damping: 30 };

/** Parent of a staggered list. */
export const listVariants: Variants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.045, delayChildren: 0.03 } },
};

/** Child of a staggered list. */
export const itemVariants: Variants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: EASE_OUT } },
};
