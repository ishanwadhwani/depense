"use client";

import { AnimatePresence, motion } from "framer-motion";
import { FiMoon, FiSun } from "react-icons/fi";
import clsx from "clsx";
import { useTheme } from "@/context/ThemeContext";

export default function ThemeToggle({ className }: { className?: string }) {
  const { theme, toggle, isMounted } = useTheme();
  const label = theme === "dark" ? "Switch to light mode" : "Switch to dark mode";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={isMounted ? label : undefined}
      className={clsx(
        "relative inline-flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl text-muted transition-colors hover:bg-surface-2 hover:text-fg active:scale-95",
        className
      )}
    >
      <AnimatePresence mode="wait" initial={false}>
        {isMounted && (
          <motion.span
            key={theme}
            initial={{ y: -14, opacity: 0, rotate: -60 }}
            animate={{ y: 0, opacity: 1, rotate: 0 }}
            exit={{ y: 14, opacity: 0, rotate: 60 }}
            transition={{ duration: 0.22 }}
            className="flex"
          >
            {theme === "dark" ? <FiSun size={18} /> : <FiMoon size={18} />}
          </motion.span>
        )}
      </AnimatePresence>
    </button>
  );
}
