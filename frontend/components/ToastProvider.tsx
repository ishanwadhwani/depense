"use client";

import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FiAlertCircle, FiCheck, FiInfo, FiX } from "react-icons/fi";
import clsx from "clsx";

type ToastType = "success" | "error" | "info";

type Toast = {
  id: string;
  type: ToastType;
  title?: string;
  message: string;
  timeout?: number;
};

type ToastContextType = {
  push: (t: Omit<Toast, "id">) => string;
  pop: (id: string) => void;
  success: (message: string, title?: string) => string;
  error: (message: string, title?: string) => string;
  info: (message: string, title?: string) => string;
};

const ToastContext = createContext<ToastContextType | null>(null);

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const counter = useRef(0);

  const pop = useCallback((id: string) => {
    setToasts((s) => s.filter((t) => t.id !== id));
  }, []);

  const push = useCallback(
    (t: Omit<Toast, "id">) => {
      counter.current += 1;
      const id = `toast-${Date.now()}-${counter.current}`;
      const timeout = t.timeout ?? (t.type === "error" ? 6000 : 4000);
      // Keep at most three on screen
      setToasts((s) => [...s.slice(-2), { ...t, id, timeout }]);
      if (timeout > 0) window.setTimeout(() => pop(id), timeout);
      return id;
    },
    [pop]
  );

  const value = useMemo<ToastContextType>(
    () => ({
      push,
      pop,
      success: (message, title) => push({ type: "success", message, title }),
      error: (message, title) => push({ type: "error", message, title }),
      info: (message, title) => push({ type: "info", message, title }),
    }),
    [push, pop]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 top-[calc(4.5rem+env(safe-area-inset-top))] z-[200] flex flex-col items-center gap-2 px-4 md:inset-x-auto md:top-auto md:right-6 md:bottom-6 md:items-end"
      >
        <AnimatePresence initial={false}>
          {toasts.map((t) => (
            <ToastCard key={t.id} toast={t} onClose={() => pop(t.id)} />
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

const icons = {
  success: <FiCheck />,
  error: <FiAlertCircle />,
  info: <FiInfo />,
};

const iconTone = {
  success: "bg-pos-soft text-pos",
  error: "bg-neg-soft text-neg",
  info: "bg-brand-soft text-brand",
};

function ToastCard({ toast, onClose }: { toast: Toast; onClose: () => void }) {
  return (
    <motion.div
      layout
      role={toast.type === "error" ? "alert" : "status"}
      initial={{ opacity: 0, y: 12, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.18 } }}
      transition={{ type: "spring", stiffness: 480, damping: 34 }}
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.6}
      onDragEnd={(_, info) => {
        if (Math.abs(info.offset.x) > 90) onClose();
      }}
      className="pointer-events-auto flex w-full max-w-sm cursor-grab items-start gap-3 rounded-2xl border border-line bg-surface p-3.5 pr-2 shadow-lg active:cursor-grabbing"
    >
      <span
        className={clsx("mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm", iconTone[toast.type])}
      >
        {icons[toast.type]}
      </span>
      <div className="min-w-0 flex-1 pt-0.5">
        {toast.title && <div className="text-sm font-semibold text-fg">{toast.title}</div>}
        <div className="text-sm leading-5 break-words text-muted">{toast.message}</div>
      </div>
      <button
        type="button"
        onClick={onClose}
        aria-label="Dismiss notification"
        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-subtle transition-colors hover:bg-surface-2 hover:text-fg"
      >
        <FiX size={14} />
      </button>
    </motion.div>
  );
}
