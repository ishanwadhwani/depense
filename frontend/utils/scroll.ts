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
  const gap = window.innerWidth - document.documentElement.clientWidth;
  document.documentElement.style.overflow = "hidden";
  if (gap > 0) document.documentElement.style.paddingRight = `${gap}px`;
}

export function unlockScroll() {
  locks = Math.max(0, locks - 1);
  if (locks > 0) return;
  document.documentElement.style.overflow = "";
  document.documentElement.style.paddingRight = "";
  lenis?.start();
}

export function scrollToTop() {
  if (lenis) lenis.scrollTo(0);
  else window.scrollTo({ top: 0, behavior: "smooth" });
}
