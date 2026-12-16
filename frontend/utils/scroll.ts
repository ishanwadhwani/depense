import type Lenis from "lenis";

/**
 * Shared handle on the smooth-scroll instance, plus a scroll lock that works
 * with or without it (Lenis is off when the user prefers reduced motion).
 */
let lenis: Lenis | null = null;
let locks = 0;

export function setLenis(instance: Lenis | null) {
  lenis = instance;
}

export function getLenis() {
  return lenis;
}

export function lockScroll() {
  locks++;
  if (locks > 1) return;
  lenis?.stop();
  // The page keeps room for the scrollbar (scrollbar-gutter in globals.css),
  // so hiding overflow does not move anything sideways.
  document.documentElement.style.overflow = "hidden";
}

export function unlockScroll() {
  locks = Math.max(0, locks - 1);
  if (locks > 0) return;
  document.documentElement.style.overflow = "";
  lenis?.start();
}

export function scrollToTop() {
  if (lenis) lenis.scrollTo(0);
  else window.scrollTo({ top: 0, behavior: "smooth" });
}
