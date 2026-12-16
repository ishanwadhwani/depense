"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { AnimatePresence, motion } from "framer-motion";
import { FaGithub, FaXTwitter } from "react-icons/fa6";
import { FiArrowUp, FiMail } from "react-icons/fi";

import Logo from "@/components/Logo";
import { useAuth } from "@/context/AuthContext";
import { SITE } from "@/utils/site";
import { scrollToTop } from "@/utils/scroll";

export default function Footer() {
  const { isLoggedIn } = useAuth();
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 600);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const year = new Date().getFullYear();

  return (
    <>
      <footer className={clsx("border-t border-line bg-surface", isLoggedIn && "pb-20 md:pb-0")}>
        <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr] lg:px-8">
          <div className="space-y-3">
            <Logo />
            <p className="max-w-xs text-sm leading-6 text-muted">
              Track shared costs with friends and family, see who owes what, and settle up with fewer payments.
            </p>
          </div>

          <FooterColumn title="Product">
            <FooterLink href="/#how-it-works">How it works</FooterLink>
            <FooterLink href="/#features">Features</FooterLink>
            <FooterLink href="/#pricing">Pricing</FooterLink>
            <FooterLink href="/#faq">FAQ</FooterLink>
          </FooterColumn>

          <FooterColumn title="Legal">
            <FooterLink href="/terms">Terms of use</FooterLink>
            <FooterLink href="/privacy">Privacy policy</FooterLink>
          </FooterColumn>

          <FooterColumn title="Contact">
            <li>
              <a
                href={`mailto:${SITE.contactEmail}`}
                className="inline-flex items-center gap-2 text-sm text-muted transition-colors hover:text-fg"
              >
                <FiMail aria-hidden="true" /> Email us
              </a>
            </li>
            <li className="flex items-center gap-2 pt-1">
              <a
                href={SITE.github}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Depense on GitHub"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line text-muted transition-colors hover:border-line-strong hover:text-fg"
              >
                <FaGithub size={16} />
              </a>
              <a
                href={SITE.x}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Depense on X"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-line text-muted transition-colors hover:border-line-strong hover:text-fg"
              >
                <FaXTwitter size={15} />
              </a>
            </li>
          </FooterColumn>
        </div>

        <div className="border-t border-line">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-1 px-4 py-5 text-xs text-subtle sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
            <span>
              © {year} {SITE.name}. Free while in beta.
            </span>
            <span>Amounts are shown in Indian rupees.</span>
          </div>
        </div>
      </footer>

      <AnimatePresence>
        {showTop && (
          <motion.button
            type="button"
            aria-label="Back to top"
            onClick={scrollToTop}
            initial={{ opacity: 0, y: 12, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.9 }}
            transition={{ type: "spring", stiffness: 420, damping: 30 }}
            className={clsx(
              "fixed right-4 z-40 hidden h-11 w-11 items-center justify-center rounded-full border border-line bg-surface text-fg shadow-md transition-colors hover:bg-surface-2 sm:flex md:right-6",
              isLoggedIn ? "bottom-24 md:bottom-6" : "bottom-6"
            )}
          >
            <FiArrowUp size={18} />
          </motion.button>
        )}
      </AnimatePresence>
    </>
  );
}

function FooterColumn({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="mb-3 text-sm font-semibold text-fg">{title}</h2>
      <ul className="space-y-2">{children}</ul>
    </div>
  );
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="text-sm text-muted transition-colors hover:text-fg">
        {children}
      </Link>
    </li>
  );
}
