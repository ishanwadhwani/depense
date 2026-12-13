"use client";

import { motion } from "framer-motion";
import { FiArrowRight, FiCheck } from "react-icons/fi";

import { ButtonLink } from "@/components/ui/Button";
import Avatar from "@/components/ui/Avatar";
import { AnimatedNumber } from "@/components/ui/Money";
import { useAuth } from "@/context/AuthContext";
import { formatINR } from "@/utils/money";
import { EASE_OUT } from "@/utils/motion";

/*
 * Example group used in the illustration. The numbers are consistent:
 * four people split three bills equally, so each share is ₹1,410.
 *   You +390, Aarav +1,790, Meera -770, Kabir -1,410
 */
const PEOPLE = [
  { id: "you", name: "You" },
  { id: "aarav", name: "Aarav Shah" },
  { id: "meera", name: "Meera Iyer" },
  { id: "kabir", name: "Kabir Singh" },
];
const BILLS = [
  { title: "Beach shack dinner", who: "Aarav paid", amount: 3200, lent: "you borrowed ₹800.00", tone: "neg" },
  { title: "Scooter rental", who: "You paid", amount: 1800, lent: "you lent ₹1,350.00", tone: "pos" },
  { title: "Ferry tickets", who: "Meera paid", amount: 640, lent: "you borrowed ₹160.00", tone: "neg" },
];
const PAYMENTS = [
  { from: "Kabir", to: "Aarav", amount: 1410 },
  { from: "Meera", to: "Aarav", amount: 380 },
  { from: "Meera", to: "you", amount: 390 },
];

export default function Hero() {
  const { isLoggedIn } = useAuth();
  return (
    <section className="relative overflow-hidden">
      <div aria-hidden="true" className="bg-grid pointer-events-none absolute inset-0 opacity-70" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-48 left-1/2 h-[520px] w-[900px] -translate-x-1/2 rounded-full bg-brand opacity-[0.14] blur-[120px]"
      />

      <div className="relative mx-auto grid w-full max-w-6xl items-center gap-14 px-4 pt-12 pb-20 sm:px-6 sm:pt-20 lg:grid-cols-[1.05fr_1fr] lg:px-8 lg:pt-24 lg:pb-28">
        <div>
          <motion.span
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: EASE_OUT }}
            className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-muted shadow-xs"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-pos" /> Free while in beta
          </motion.span>

          <motion.h1
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: EASE_OUT, delay: 0.05 }}
            className="mt-5 text-[2.5rem] leading-[1.05] font-semibold tracking-[-0.035em] text-balance text-fg sm:text-6xl"
          >
            Know who owes what, without the spreadsheet.
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: EASE_OUT, delay: 0.12 }}
            className="mt-5 max-w-xl text-lg leading-8 text-pretty text-muted"
          >
            Add what you paid and who it was for. Depense keeps a running balance for everyone in the group and
            shows the fewest payments needed to settle up.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: EASE_OUT, delay: 0.2 }}
            className="mt-8 flex flex-col gap-3 sm:flex-row"
          >
            {isLoggedIn ? (
              <ButtonLink href="/groups" size="lg" icon={<FiArrowRight />} className="flex-row-reverse">
                Open your groups
              </ButtonLink>
            ) : (
              <ButtonLink href="/auth/signup" size="lg" icon={<FiArrowRight />} className="flex-row-reverse">
                Get started free
              </ButtonLink>
            )}
            <ButtonLink href="/#how-it-works" size="lg" variant="secondary">
              See how it works
            </ButtonLink>
          </motion.div>

          <motion.ul
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.7, delay: 0.35 }}
            className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted"
          >
            {["No card needed", "Works in any browser", "No ads"].map((t) => (
              <li key={t} className="flex items-center gap-2">
                <FiCheck className="text-pos" aria-hidden="true" /> {t}
              </li>
            ))}
          </motion.ul>
        </div>

        <HeroCard />
      </div>
    </section>
  );
}

function HeroCard() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 30, rotate: 1.5 }}
      animate={{ opacity: 1, y: 0, rotate: 0 }}
      transition={{ duration: 0.9, ease: EASE_OUT, delay: 0.15 }}
      className="relative mx-auto w-full max-w-md lg:max-w-none"
      role="img"
      aria-label="Example: a Goa trip group where you get back 390 rupees"
    >
      <div aria-hidden="true" className="card relative overflow-hidden p-5 shadow-lg sm:p-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="avatar flex h-10 w-10 items-center justify-center rounded-xl font-semibold" style={{ "--h": 32 } as React.CSSProperties}>
              G
            </span>
            <div>
              <div className="font-semibold text-fg">Goa trip</div>
              <div className="text-xs text-muted">4 members</div>
            </div>
          </div>
          <div className="flex -space-x-2">
            {PEOPLE.map((p) => (
              <Avatar key={p.id} name={p.name === "You" ? "Riya Kapoor" : p.name} seed={p.id} size="xs" ring />
            ))}
          </div>
        </div>

        <div className="mt-5 rounded-xl bg-pos-soft px-4 py-3">
          <div className="text-xs font-medium text-pos/80">Your balance</div>
          <div className="mt-0.5 flex items-baseline gap-2 text-pos">
            <span className="text-sm font-medium">You get back</span>
            <AnimatedNumber value={390} duration={1.6} className="text-2xl font-semibold tracking-tight" />
          </div>
        </div>

        <ul className="mt-4 divide-y divide-line">
          {BILLS.map((b, i) => (
            <motion.li
              key={b.title}
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.5, ease: EASE_OUT, delay: 0.5 + i * 0.15 }}
              className="flex items-center gap-3 py-3"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-soft text-sm font-semibold text-brand">
                {b.title.charAt(0)}
              </span>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-fg">{b.title}</div>
                <div className="text-xs text-muted">{b.who}</div>
              </div>
              <div className="text-right">
                <div className="tnum text-sm font-semibold text-fg">{formatINR(b.amount)}</div>
                <div className={"tnum text-[11px] " + (b.tone === "pos" ? "text-pos" : "text-neg")}>{b.lent}</div>
              </div>
            </motion.li>
          ))}
        </ul>

        <div className="mt-2 rounded-xl border border-line bg-surface-2/60 p-3.5">
          <div className="mb-2 text-xs font-medium text-muted">Fewest payments to settle</div>
          <ul className="space-y-1.5">
            {PAYMENTS.map((p, i) => (
              <motion.li
                key={`${p.from}-${p.to}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: EASE_OUT, delay: 1.05 + i * 0.12 }}
                className="flex items-center justify-between text-sm"
              >
                <span className="text-fg">
                  {p.from} <span className="text-subtle">pays</span> {p.to}
                </span>
                <span className={"tnum font-medium " + (p.to === "you" ? "text-pos" : "text-fg")}>{formatINR(p.amount)}</span>
              </motion.li>
            ))}
          </ul>
        </div>
      </div>

      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.9, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 22, delay: 1.5 }}
        className="absolute -bottom-5 -left-3 hidden items-center gap-2 rounded-2xl border border-line bg-surface px-3.5 py-2.5 text-sm shadow-md sm:flex"
      >
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-pos-soft text-pos">
          <FiCheck size={13} />
        </span>
        <span className="font-medium text-fg">Meera paid you ₹390</span>
      </motion.div>
    </motion.div>
  );
}
