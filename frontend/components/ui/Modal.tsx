"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useDragControls } from "framer-motion";
import clsx from "clsx";
import { FiX } from "react-icons/fi";
import { lockScroll, unlockScroll } from "@/utils/scroll";
import { useMediaQuery } from "@/utils/hooks";

type ModalProps = {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  children?: React.ReactNode;
  footer?: React.ReactNode;
  size?: "sm" | "md" | "lg";
  /** When false, clicking outside or pressing Escape does nothing. */
  dismissible?: boolean;
};

const widths = { sm: "sm:max-w-md", md: "sm:max-w-lg", lg: "sm:max-w-2xl" };

/** Open dialogs, newest last. Only the top one reacts to Escape. */
const openStack: symbol[] = [];

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

/**
 * Dialog that is a centred card on larger screens and a bottom sheet on
 * phones (drag the handle down to close). Locks page scroll, traps focus,
 * closes on Escape and gives focus back to whatever opened it.
 */
export default function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
  dismissible = true,
}: ModalProps) {
  const [mounted, setMounted] = useState(false);
  const isMobile = useMediaQuery("(max-width: 639px)");
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const descId = useId();
  const drag = useDragControls();

  useEffect(() => setMounted(true), []);

  // Escape is handled on the document, so it still works when focus has
  // left the dialog (for example after a button inside it was disabled).
  const latest = useRef({ onClose, dismissible });
  latest.current = { onClose, dismissible };
  useEffect(() => {
    if (!open) return;
    const id = Symbol("modal");
    openStack.push(id);
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || openStack[openStack.length - 1] !== id) return;
      if (!latest.current.dismissible) return;
      e.preventDefault();
      latest.current.onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      openStack.splice(openStack.indexOf(id), 1);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    lockScroll();
    const opener = document.activeElement as HTMLElement | null;
    const timer = window.setTimeout(() => {
      const target = panelRef.current?.querySelector<HTMLElement>("[data-autofocus]");
      (target ?? panelRef.current)?.focus({ preventScroll: true });
    }, 40);
    return () => {
      window.clearTimeout(timer);
      unlockScroll();
      opener?.focus?.({ preventScroll: true });
    };
  }, [open]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "Tab") return;
    const nodes = panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE);
    if (!nodes || nodes.length === 0) return;
    const first = nodes[0];
    const last = nodes[nodes.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  if (!mounted) return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[100] flex items-end justify-center sm:items-center sm:p-6"
          onKeyDown={onKeyDown}
        >
          <motion.div
            aria-hidden="true"
            className="absolute inset-0 bg-[rgb(8_9_14/0.5)] backdrop-blur-[3px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={dismissible ? onClose : undefined}
          />
          <motion.div
            ref={panelRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            aria-describedby={description ? descId : undefined}
            tabIndex={-1}
            className={clsx(
              "relative z-10 flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-[28px] border border-line bg-surface shadow-lg outline-none sm:max-h-[86vh] sm:rounded-2xl",
              widths[size]
            )}
            initial={isMobile ? { y: "100%" } : { opacity: 0, scale: 0.96, y: 10 }}
            animate={isMobile ? { y: 0 } : { opacity: 1, scale: 1, y: 0 }}
            exit={isMobile ? { y: "100%" } : { opacity: 0, scale: 0.97, y: 6 }}
            transition={
              isMobile
                ? { type: "spring", damping: 36, stiffness: 380 }
                : { type: "spring", damping: 32, stiffness: 440 }
            }
            drag={isMobile && dismissible ? "y" : false}
            dragControls={drag}
            dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0, bottom: 0.8 }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 110 || info.velocity.y > 600) onClose();
            }}
          >
            {isMobile && (
              <div
                className="flex cursor-grab touch-none justify-center pt-3 pb-1 active:cursor-grabbing"
                onPointerDown={(e) => drag.start(e)}
              >
                <span className="h-1.5 w-10 rounded-full bg-line-strong" />
              </div>
            )}

            <div className="flex items-start justify-between gap-4 px-5 pt-3 sm:px-6 sm:pt-6">
              <div className="min-w-0">
                <h2 id={titleId} className="text-lg font-semibold tracking-tight text-fg">
                  {title}
                </h2>
                {description && (
                  <p id={descId} className="mt-1 text-sm leading-6 text-muted">
                    {description}
                  </p>
                )}
              </div>
              {dismissible && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="-mt-1 -mr-2 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-surface-2 hover:text-fg active:scale-95"
                >
                  <FiX size={18} />
                </button>
              )}
            </div>

            <div
              data-lenis-prevent
              className={clsx(
                "flex-1 overflow-y-auto overscroll-contain px-5 pt-4 sm:px-6",
                footer ? "pb-5" : "pb-[max(1.5rem,env(safe-area-inset-bottom))]"
              )}
            >
              {children}
            </div>

            {footer && (
              <div className="border-t border-line bg-surface-2/60 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-6">
                {footer}
              </div>
            )}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
