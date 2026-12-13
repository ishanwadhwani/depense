import clsx from "clsx";

/** Class names for buttons. Plain module, so server components can use it too. */
export type ButtonVariant = "primary" | "secondary" | "ghost" | "soft" | "danger" | "danger-ghost";
export type ButtonSize = "sm" | "md" | "lg" | "icon" | "icon-sm";

const base =
  "relative inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl font-medium select-none " +
  "transition-[background-color,color,border-color,box-shadow,transform,opacity] duration-200 ease-out-expo " +
  "active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand";

const variants: Record<ButtonVariant, string> = {
  primary:
    "bg-brand text-on-brand shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_8px_20px_-8px_var(--brand-glow)] hover:bg-brand-hover hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_10px_24px_-8px_var(--brand-glow)]",
  secondary: "border border-line bg-surface text-fg shadow-xs hover:border-line-strong hover:bg-surface-2",
  ghost: "text-muted hover:bg-surface-2 hover:text-fg",
  soft: "bg-brand-soft text-brand hover:brightness-95 dark:hover:brightness-125",
  danger: "bg-neg-solid text-white shadow-[0_8px_20px_-10px_rgba(225,29,72,0.6)] hover:brightness-110",
  "danger-ghost": "text-neg hover:bg-neg-soft",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-sm",
  md: "h-10 px-4 text-sm",
  lg: "h-12 px-6 text-[15px]",
  icon: "h-10 w-10",
  "icon-sm": "h-8 w-8",
};

export function buttonClasses(variant: ButtonVariant = "primary", size: ButtonSize = "md", className?: string) {
  return clsx(base, variants[variant], sizes[size], className);
}
