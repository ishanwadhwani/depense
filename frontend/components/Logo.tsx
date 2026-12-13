import Link from "next/link";
import clsx from "clsx";

/** Wordmark with a small split-circle mark: one coin, two halves. */
export default function Logo({ className, href = "/" }: { className?: string; href?: string }) {
  return (
    <Link
      href={href}
      aria-label="Depense home"
      className={clsx("group inline-flex items-center gap-2 text-[17px] font-semibold tracking-tight text-fg", className)}
    >
      <svg
        viewBox="0 0 28 28"
        className="h-7 w-7 transition-transform duration-500 ease-out-expo group-hover:rotate-[20deg]"
        aria-hidden="true"
      >
        <rect width="28" height="28" rx="8" className="fill-brand" />
        <path d="M14 6a8 8 0 0 0 0 16Z" className="fill-on-brand" opacity="0.95" />
        <path d="M15.5 6.2a8 8 0 0 1 0 15.6Z" className="fill-on-brand" opacity="0.45" />
      </svg>
      <span>depense</span>
    </Link>
  );
}
