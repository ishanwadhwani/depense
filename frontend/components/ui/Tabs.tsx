"use client";

import React, { useRef } from "react";
import { motion } from "framer-motion";
import clsx from "clsx";

export type TabItem<T extends string> = {
  id: T;
  label: string;
  icon?: React.ReactNode;
  badge?: React.ReactNode;
};

type TabsProps<T extends string> = {
  items: TabItem<T>[];
  value: T;
  onChange: (id: T) => void;
  /** Unique per page, so the underline animates between this set of tabs only. */
  layoutId: string;
  className?: string;
};

/** Arrow keys move between options, the way native tab lists behave. */
function useArrowKeys<T extends string>(items: TabItem<T>[], value: T, onChange: (id: T) => void) {
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const index = items.findIndex((i) => i.id === value);
    let next = index;
    if (e.key === "ArrowRight") next = (index + 1) % items.length;
    if (e.key === "ArrowLeft") next = (index - 1 + items.length) % items.length;
    if (e.key === "Home") next = 0;
    if (e.key === "End") next = items.length - 1;
    const id = items[next].id;
    onChange(id);
    refs.current[id]?.focus();
  };
  return { refs, onKeyDown };
}

export function Tabs<T extends string>({ items, value, onChange, layoutId, className }: TabsProps<T>) {
  const { refs, onKeyDown } = useArrowKeys(items, value, onChange);
  return (
    <div
      role="tablist"
      onKeyDown={onKeyDown}
      className={clsx("scrollbar-hide relative flex gap-1 overflow-x-auto border-b border-line", className)}
    >
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            ref={(el) => {
              refs.current[item.id] = el;
            }}
            type="button"
            role="tab"
            id={`tab-${item.id}`}
            aria-selected={active}
            aria-controls={`panel-${item.id}`}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(item.id)}
            className={clsx(
              "relative flex h-12 items-center gap-2 px-3 text-sm font-medium whitespace-nowrap transition-colors duration-200 sm:px-4",
              active ? "text-fg" : "text-muted hover:text-fg"
            )}
          >
            {item.icon && <span className={clsx("transition-colors", active && "text-brand")}>{item.icon}</span>}
            {item.label}
            {item.badge}
            {active && (
              <motion.span
                layoutId={layoutId}
                className="absolute inset-x-2 -bottom-px h-[2px] rounded-full bg-brand"
                transition={{ type: "spring", stiffness: 520, damping: 40 }}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

type SegmentedProps<T extends string> = TabsProps<T> & {
  size?: "sm" | "md";
  fullWidth?: boolean;
  label?: string;
};

/** Pill switcher for two to four options, such as filters or split modes. */
export function Segmented<T extends string>({
  items,
  value,
  onChange,
  layoutId,
  size = "md",
  fullWidth,
  label,
  className,
}: SegmentedProps<T>) {
  const { refs, onKeyDown } = useArrowKeys(items, value, onChange);
  return (
    <div
      role="radiogroup"
      aria-label={label}
      onKeyDown={onKeyDown}
      className={clsx(
        "relative inline-flex rounded-xl border border-line bg-surface-2 p-1",
        fullWidth && "flex w-full",
        className
      )}
    >
      {items.map((item) => {
        const active = item.id === value;
        return (
          <button
            key={item.id}
            ref={(el) => {
              refs.current[item.id] = el;
            }}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(item.id)}
            className={clsx(
              "relative flex items-center justify-center gap-1.5 rounded-lg font-medium whitespace-nowrap transition-colors duration-200",
              size === "sm" ? "h-7 px-2.5 text-xs" : "h-8 px-3.5 text-sm",
              fullWidth && "flex-1",
              active ? "text-fg" : "text-muted hover:text-fg"
            )}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                className="absolute inset-0 rounded-lg border border-line bg-surface shadow-xs"
                transition={{ type: "spring", stiffness: 520, damping: 40 }}
              />
            )}
            <span className="relative z-10 flex items-center gap-1.5">
              {item.icon}
              {item.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
