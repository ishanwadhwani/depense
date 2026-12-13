"use client";

import React, { forwardRef, useId } from "react";
import clsx from "clsx";
import { AnimatePresence, motion } from "framer-motion";
import { FiChevronDown } from "react-icons/fi";

type FieldShellProps = {
  id: string;
  label?: React.ReactNode;
  error?: string;
  hint?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
};

/** Label, control, then either the error or the hint below it. */
export function FieldShell({ id, label, error, hint, className, children }: FieldShellProps) {
  return (
    <div className={clsx("space-y-1.5", className)}>
      {label && (
        <label htmlFor={id} className="block text-sm font-medium text-fg">
          {label}
        </label>
      )}
      {children}
      <AnimatePresence initial={false} mode="wait">
        {error ? (
          <motion.p
            key="error"
            id={`${id}-error`}
            role="alert"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18 }}
            className="text-sm text-neg"
          >
            {error}
          </motion.p>
        ) : hint ? (
          <motion.p key="hint" id={`${id}-hint`} className="text-xs text-muted" initial={false}>
            {hint}
          </motion.p>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

export type InputProps = Omit<React.InputHTMLAttributes<HTMLInputElement>, "prefix"> & {
  label?: React.ReactNode;
  error?: string;
  hint?: React.ReactNode;
  icon?: React.ReactNode;
  /** Text shown inside the field on the left, such as "₹". */
  prefix?: string;
  /** Element inside the field on the right, such as a show password button. */
  trailing?: React.ReactNode;
  wrapperClassName?: string;
};

const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, hint, icon, prefix, trailing, className, wrapperClassName, id, ...rest },
  ref
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;

  return (
    <FieldShell id={inputId} label={label} error={error} hint={hint} className={wrapperClassName}>
      <div className="relative">
        {(icon || prefix) && (
          <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-subtle">
            {icon ?? <span className="text-[15px] font-medium text-muted">{prefix}</span>}
          </span>
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={clsx("field", (icon || prefix) && "pl-10", trailing && "pr-12", className)}
          {...rest}
        />
        {trailing && <span className="absolute top-1/2 right-1.5 -translate-y-1/2">{trailing}</span>}
      </div>
    </FieldShell>
  );
});

export default Input;

export type SelectProps = React.SelectHTMLAttributes<HTMLSelectElement> & {
  label?: React.ReactNode;
  error?: string;
  hint?: React.ReactNode;
  wrapperClassName?: string;
};

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { label, error, hint, className, wrapperClassName, id, children, ...rest },
  ref
) {
  const autoId = useId();
  const selectId = id ?? autoId;
  return (
    <FieldShell id={selectId} label={label} error={error} hint={hint} className={wrapperClassName}>
      <div className="relative">
        <select
          ref={ref}
          id={selectId}
          aria-invalid={error ? true : undefined}
          className={clsx("field appearance-none pr-10", className)}
          {...rest}
        >
          {children}
        </select>
        <FiChevronDown className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-subtle" />
      </div>
    </FieldShell>
  );
});
