"use client";

import { AnimatePresence, motion } from "framer-motion";
import { FiArrowRight, FiCheckCircle } from "react-icons/fi";

import Avatar from "@/components/ui/Avatar";
import Button from "@/components/ui/Button";
import { Switch } from "@/components/ui/Misc";
import { BalanceBadge } from "@/components/ui/Money";
import { formatINR } from "@/utils/money";
import { EASE_OUT } from "@/utils/motion";
import type { Balance, Settlement } from "@/utils/types";

type Props = {
  balances: Balance[];
  settlements: Settlement[];
  simplify: boolean;
  onSimplifyChange: (v: boolean) => void;
  meId: string;
  onRecord: (s: Settlement) => void;
};

export default function BalancesPanel({ balances, settlements, simplify, onSimplifyChange, meId, onRecord }: Props) {
  const label = (id: string, name?: string | null) => (id === meId ? "You" : name || "Former member");
  const sorted = [...balances].sort((a, b) => (a.userId === meId ? -1 : b.userId === meId ? 1 : b.balance - a.balance));

  return (
    <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr]">
      <section className="card p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-semibold text-fg">Who pays whom</h2>
            <p className="mt-1 max-w-md text-sm leading-6 text-muted">
              {simplify
                ? "The fewest payments that settle everyone. Your expenses stay exactly as they are."
                : "What each person owes each other person, after payments so far."}
            </p>
          </div>
          <label className="flex items-center gap-2.5 text-sm font-medium text-fg">
            Simplify debts
            <Switch checked={simplify} onChange={onSimplifyChange} label="Simplify debts" />
          </label>
        </div>

        <ul className="mt-5 space-y-2">
          <AnimatePresence initial={false} mode="popLayout">
            {settlements.length === 0 ? (
              <motion.li
                key="settled"
                initial={{ opacity: 0, scale: 0.98 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
                className="flex items-center gap-3 rounded-xl bg-pos-soft px-4 py-4 text-sm font-medium text-pos"
              >
                <FiCheckCircle size={18} /> Everyone is settled up. Nothing to pay.
              </motion.li>
            ) : (
              settlements.map((s) => {
                const involvesMe = s.fromId === meId || s.toId === meId;
                return (
                  <motion.li
                    key={`${s.fromId}-${s.toId}`}
                    layout
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.97 }}
                    transition={{ duration: 0.3, ease: EASE_OUT }}
                    className={
                      "flex flex-wrap items-center gap-3 rounded-xl border px-3 py-3 sm:flex-nowrap sm:px-4 " +
                      (involvesMe ? "border-brand/30 bg-brand-soft/60" : "border-line")
                    }
                  >
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <Avatar name={s.fromName} seed={s.fromId} size="sm" />
                      <FiArrowRight className="shrink-0 text-subtle" aria-hidden="true" />
                      <Avatar name={s.toName} seed={s.toId} size="sm" />
                      <p className="ml-1 min-w-0 text-sm leading-5 text-fg">
                        <span className="font-medium">{label(s.fromId, s.fromName)}</span>{" "}
                        {s.fromId === meId ? "owe" : "owes"}{" "}
                        <span className="font-medium">{s.toId === meId ? "you" : label(s.toId, s.toName)}</span>
                      </p>
                    </div>
                    <div className="flex w-full items-center justify-between gap-3 sm:w-auto">
                      <span
                        className={
                          "tnum font-semibold " + (s.fromId === meId ? "text-neg" : s.toId === meId ? "text-pos" : "text-fg")
                        }
                      >
                        {formatINR(s.amount)}
                      </span>
                      <Button size="sm" variant="secondary" onClick={() => onRecord(s)}>
                        Mark paid
                      </Button>
                    </div>
                  </motion.li>
                );
              })
            )}
          </AnimatePresence>
        </ul>
      </section>

      <section className="card p-5 sm:p-6">
        <h2 className="font-semibold text-fg">Each person</h2>
        <p className="mt-1 text-sm leading-6 text-muted">Green gets money back. Red owes money.</p>
        <ul className="mt-4 divide-y divide-line">
          {sorted.map((b) => (
            <li key={b.userId} className="flex items-center gap-3 py-3">
              <Avatar name={b.name} seed={b.userId} size="sm" />
              <span className="min-w-0 flex-1 truncate text-sm font-medium text-fg">{label(b.userId, b.name)}</span>
              <BalanceBadge balance={b.balance} short isYou={b.userId === meId} size="sm" />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
