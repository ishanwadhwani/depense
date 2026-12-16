"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import clsx from "clsx";
import { FiCreditCard, FiLogOut, FiMenu, FiUser, FiUsers, FiX } from "react-icons/fi";

import { useAuth } from "@/context/AuthContext";
import Logo from "@/components/Logo";
import ThemeToggle from "@/components/ThemeToggle";
import Avatar from "@/components/ui/Avatar";
import { ButtonLink } from "@/components/ui/Button";
import { EASE_OUT } from "@/utils/motion";
import { lockScroll, unlockScroll } from "@/utils/scroll";

export const APP_LINKS = [
  { name: "Groups", href: "/groups", icon: FiUsers, match: ["/groups", "/group"] },
  { name: "Expenses", href: "/expenses", icon: FiCreditCard, match: ["/expenses"] },
  { name: "Profile", href: "/profile", icon: FiUser, match: ["/profile"] },
];

const SITE_LINKS = [
  { name: "How it works", href: "/#how-it-works" },
  { name: "Features", href: "/#features" },
  { name: "Pricing", href: "/#pricing" },
  { name: "FAQ", href: "/#faq" },
];

export const isActive = (pathname: string, match: string[]) =>
  match.some((m) => pathname === m || pathname.startsWith(m + "/"));

export default function Navbar() {
  const { isLoggedIn, isReady, logout, user } = useAuth();
  const pathname = usePathname() || "/";
  const router = useRouter();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 6);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // Close the mobile menu on navigation and on Escape
  useEffect(() => setMenuOpen(false), [pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    lockScroll();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      unlockScroll();
      window.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const handleLogout = async () => {
    await logout();
    router.push("/");
  };

  const showApp = isReady && isLoggedIn;

  return (
    <header
      className={clsx(
        "sticky top-0 z-50 border-b transition-[background-color,border-color,box-shadow] duration-300",
        scrolled || menuOpen
          ? "border-line bg-[var(--header-bg)] shadow-[0_1px_0_rgba(0,0,0,0.02)] backdrop-blur-xl backdrop-saturate-150"
          : "border-transparent bg-transparent"
      )}
    >
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <Logo href={showApp ? "/groups" : "/"} />

        {/* Desktop links */}
        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {showApp
            ? APP_LINKS.map((link) => {
                const active = isActive(pathname, link.match);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    aria-current={active ? "page" : undefined}
                    className={clsx(
                      "relative rounded-lg px-3.5 py-2 text-sm font-medium transition-colors",
                      active ? "text-fg" : "text-muted hover:text-fg"
                    )}
                  >
                    {active && (
                      <motion.span
                        layoutId="nav-pill"
                        className="absolute inset-0 rounded-lg bg-surface-2"
                        transition={{ type: "spring", stiffness: 500, damping: 38 }}
                      />
                    )}
                    <span className="relative">{link.name}</span>
                  </Link>
                );
              })
            : isReady &&
              SITE_LINKS.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="rounded-lg px-3.5 py-2 text-sm font-medium text-muted transition-colors hover:text-fg"
                >
                  {link.name}
                </Link>
              ))}
        </nav>

        <div className="flex items-center gap-1.5">
          <ThemeToggle />

          {/* Desktop account area */}
          {isReady && (
            <div className="hidden items-center gap-2 md:flex">
              {showApp ? (
                <>
                  <Link
                    href="/profile"
                    className="flex items-center gap-2 rounded-xl py-1 pr-2 pl-1 text-sm font-medium text-fg transition-colors hover:bg-surface-2"
                  >
                    <Avatar name={user?.name} seed={user?.id} size="sm" />
                    <span className="max-w-[10rem] truncate">{user?.name}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    aria-label="Log out"
                    title="Log out"
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-muted transition-colors hover:bg-surface-2 hover:text-fg active:scale-95"
                  >
                    <FiLogOut size={17} />
                  </button>
                </>
              ) : (
                <>
                  <ButtonLink href="/auth/login" variant="ghost">
                    Log in
                  </ButtonLink>
                  <ButtonLink href="/auth/signup">Sign up free</ButtonLink>
                </>
              )}
            </div>
          )}

          {/* Mobile: signed-in users get the bottom tab bar, so only an avatar here */}
          {showApp && (
            <Link href="/profile" aria-label="Your profile" className="md:hidden">
              <Avatar name={user?.name} seed={user?.id} size="sm" />
            </Link>
          )}
          {isReady && !showApp && (
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-fg transition-colors hover:bg-surface-2 md:hidden"
            >
              {menuOpen ? <FiX size={20} /> : <FiMenu size={20} />}
            </button>
          )}
        </div>
      </div>

      {/* Mobile menu for visitors */}
      <AnimatePresence>
        {menuOpen && (
          <>
            <motion.div
              aria-hidden="true"
              className="fixed inset-0 top-16 z-40 bg-[rgb(8_9_14/0.35)] md:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMenuOpen(false)}
            />
            <motion.nav
              aria-label="Mobile"
              className="absolute inset-x-0 top-16 z-50 border-b border-line bg-surface px-4 pt-2 pb-5 shadow-lg md:hidden"
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.28, ease: EASE_OUT }}
            >
              <ul className="flex flex-col">
                {SITE_LINKS.map((link, i) => (
                  <motion.li
                    key={link.href}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.04 * i + 0.05, duration: 0.3, ease: EASE_OUT }}
                  >
                    <Link
                      href={link.href}
                      onClick={() => setMenuOpen(false)}
                      className="flex h-12 items-center rounded-xl px-3 text-[15px] font-medium text-fg active:bg-surface-2"
                    >
                      {link.name}
                    </Link>
                  </motion.li>
                ))}
              </ul>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <ButtonLink href="/auth/login" variant="secondary" size="lg">
                  Log in
                </ButtonLink>
                <ButtonLink href="/auth/signup" size="lg">
                  Sign up free
                </ButtonLink>
              </div>
            </motion.nav>
          </>
        )}
      </AnimatePresence>
    </header>
  );
}
