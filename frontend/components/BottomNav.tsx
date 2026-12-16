"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import clsx from "clsx";
import { useAuth } from "@/context/AuthContext";
import { APP_LINKS, isActive } from "@/components/Navbar";

/** Thumb-friendly tab bar for signed-in users on phones. */
export default function BottomNav() {
  const { isLoggedIn, isReady } = useAuth();
  const pathname = usePathname() || "/";
  if (!isReady || !isLoggedIn) return null;

  return (
    <nav
      aria-label="App"
      className="fixed inset-x-0 bottom-0 z-50 border-t border-line bg-[var(--header-bg)] pb-[env(safe-area-inset-bottom)] backdrop-blur-xl backdrop-saturate-150 md:hidden"
    >
      <ul className="mx-auto grid max-w-md grid-cols-3">
        {APP_LINKS.map(({ name, href, icon: Icon, match }) => {
          const active = isActive(pathname, match);
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={clsx(
                  "relative flex h-16 flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors active:scale-95",
                  active ? "text-brand" : "text-muted"
                )}
              >
                {active && (
                  <motion.span
                    layoutId="bottom-nav-pill"
                    className="absolute top-2 h-8 w-14 rounded-full bg-brand-soft"
                    transition={{ type: "spring", stiffness: 520, damping: 38 }}
                  />
                )}
                <Icon size={19} className="relative" />
                <span className="relative">{name}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
