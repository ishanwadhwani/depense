"use client";

import { motion } from "framer-motion";
import { EASE_OUT } from "@/utils/motion";

/** Every page fades up gently when you arrive on it. */
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: EASE_OUT }}
    >
      {children}
    </motion.div>
  );
}
