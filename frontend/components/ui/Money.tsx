"use client";

import React, { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { animate, useReducedMotion } from "framer-motion";
import { FiArrowDownLeft, FiArrowUpRight, FiCheck } from "react-icons/fi";
import { balanceText, formatINR, shortBalanceText, toneOf, type Tone } from "@/utils/money";
import { EASE_OUT } from "@/utils/motion";

export const toneText: Record<Tone, string> = {
  pos: "text-pos",
  neg: "text-neg",
  zero: "text-muted",
};

const toneSoft: Record<Tone, string> = {
  pos: "bg-pos-soft text-pos",
  neg: "bg-neg-soft text-neg",
  zero: "bg-surface-2 text-muted",
};

/** Arrow into you for money coming back, out of you for money you owe. */
export function ToneIcon({ tone, className }: { tone: Tone; className?: string }) {
  const Icon = tone === "pos" ? FiArrowDownLeft : tone === "neg" ? FiArrowUpRight : FiCheck;
  return <Icon aria-hidden="true" className={className} />;
}

export function Money({ value, className, whole }: { value: number; className?: string; whole?: boolean }) {
  return <span className={clsx("tnum", className)}>{formatINR(value, { whole })}</span>;
}

/**
 * Coloured pill that always says the direction in words, so the meaning never
 * depends on colour alone.
 */
export function BalanceBadge({
  balance,
  who = "you",
  short,
  isYou,
  size = "md",
  className,
}: {
  balance: number;
  /** "you" or a person's name. Ignored when `short` is set. */
  who?: "you" | string;
  /** Use the short form ("gets back ₹X") next to a name that is already shown. */
  short?: boolean;
  isYou?: boolean;
  size?: "sm" | "md";
  className?: string;
}) {
  const tone = toneOf(balance);
  return (
    <span
      className={clsx(
        "tnum inline-flex items-center gap-1.5 rounded-full font-medium whitespace-nowrap",
        toneSoft[tone],
        size === "sm" ? "px-2 py-0.5 text-xs" : "px-2.5 py-1 text-[13px]",
        className
      )}
    >
      <ToneIcon tone={tone} className={size === "sm" ? "h-3 w-3" : "h-3.5 w-3.5"} />
      {short ? shortBalanceText(balance, isYou) : balanceText(balance, who)}
    </span>
  );
}

/**
 * Counts up (or down) to a new value. Screen readers get the final value
 * only, not every frame.
 */
export function AnimatedNumber({
  value,
  format = (n: number) => formatINR(n),
  className,
  duration = 0.9,
}: {
  value: number;
  format?: (n: number) => string;
  className?: string;
  duration?: number;
}) {
  const reduce = useReducedMotion();
  const [display, setDisplay] = useState(reduce ? value : 0);
  const from = useRef(reduce ? value : 0);

  useEffect(() => {
    if (reduce) {
      from.current = value;
      setDisplay(value);
      return;
    }
    const controls = animate(from.current, value, {
      duration,
      ease: EASE_OUT,
      onUpdate: (v) => {
        from.current = v;
        setDisplay(v);
      },
    });
    return () => controls.stop();
  }, [value, reduce, duration]);

  return (
    <span className={clsx("tnum", className)}>
      <span aria-hidden="true">{format(display)}</span>
      <span className="sr-only">{format(value)}</span>
    </span>
  );
}
