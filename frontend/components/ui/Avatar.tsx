import React from "react";
import clsx from "clsx";
import { getInitials } from "@/utils/helpers";

/** Same person, same colour, everywhere. */
export function hueOf(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) % 360;
  return h;
}

const sizes = {
  xs: "h-6 w-6 text-[10px]",
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-14 w-14 text-lg",
  xl: "h-20 w-20 text-2xl",
};

export default function Avatar({
  name,
  seed,
  size = "md",
  ring,
  className,
}: {
  name?: string | null;
  seed?: string | null;
  size?: keyof typeof sizes;
  ring?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={clsx(
        "avatar inline-flex shrink-0 items-center justify-center rounded-full font-semibold tracking-tight select-none",
        sizes[size],
        ring && "ring-2 ring-surface",
        className
      )}
      style={{ "--h": hueOf(seed || name || "?") } as React.CSSProperties}
    >
      {size === "xs" ? getInitials(name ?? undefined).charAt(0) : getInitials(name ?? undefined)}
    </span>
  );
}

export function AvatarStack({
  people,
  max = 4,
  size = "sm",
}: {
  people: { id: string; name?: string | null }[];
  max?: number;
  size?: keyof typeof sizes;
}) {
  const shown = people.slice(0, max);
  const extra = people.length - shown.length;
  return (
    <div className="flex -space-x-2">
      {shown.map((p) => (
        <Avatar key={p.id} name={p.name} seed={p.id} size={size} ring />
      ))}
      {extra > 0 && (
        <span
          className={clsx(
            "inline-flex shrink-0 items-center justify-center rounded-full bg-surface-3 font-semibold text-muted ring-2 ring-surface",
            sizes[size]
          )}
        >
          +{extra}
        </span>
      )}
    </div>
  );
}
