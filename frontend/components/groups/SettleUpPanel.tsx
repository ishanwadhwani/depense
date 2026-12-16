"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { FiCheckCircle, FiInfo } from "react-icons/fi";

import Avatar from "@/components/ui/Avatar";
import Button from "@/components/ui/Button";
import Input, { Select } from "@/components/ui/Input";
import { formatINR, parseAmount } from "@/utils/money";
import { itemVariants, listVariants } from "@/utils/motion";
import type { Member, Settlement } from "@/utils/types";

type Props = {
  settlements: Settlement[];
  members: Member[];
  meId: string;
  /** Records "fromId paid toId amount". Resolves true when saved. */
  onRecord: (fromId: string, toId: string, amount: number) => Promise<boolean>;
};

export default function SettleUpPanel({ settlements, members, meId, onRecord }: Props) {
  const iOwe = settlements.filter((s) => s.fromId === meId);
  const owedToMe = settlements.filter((s) => s.toId === meId);
  const nameOf = (id: string) =>
    id === meId ? "You" : members.find((m) => m.userId === id)?.user?.name ?? "Former member";

  return (
    <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr]">
      <div className="space-y-6">
        <div className="flex gap-3 rounded-2xl border border-line bg-surface-2/60 p-4 text-sm leading-6 text-muted">
          <FiInfo className="mt-1 shrink-0 text-brand" aria-hidden="true" />
          <p>
            Depense does not move money. Pay each other by UPI, cash or bank transfer, then record the payment here
            so everyone&#39;s balances update.
          </p>
        </div>

        <DebtSection
          title="You owe"
          empty="You do not owe anyone in this group."
          items={iOwe}
          personOf={(s) => ({ id: s.toId, name: nameOf(s.toId) })}
          amountClass="text-neg"
          action="I paid this"
          onAction={(s) => onRecord(s.fromId, s.toId, s.amount)}
        />
        <DebtSection
          title="Owed to you"
          empty="Nobody owes you anything here."
          items={owedToMe}
          personOf={(s) => ({ id: s.fromId, name: nameOf(s.fromId) })}
          amountClass="text-pos"
          action="I got this"
          onAction={(s) => onRecord(s.fromId, s.toId, s.amount)}
        />
      </div>

      <OtherPayment members={members} meId={meId} nameOf={nameOf} onRecord={onRecord} />
    </div>
  );
}

function DebtSection({
  title,
  empty,
  items,
  personOf,
  amountClass,
  action,
  onAction,
}: {
  title: string;
  empty: string;
  items: Settlement[];
  personOf: (s: Settlement) => { id: string; name: string };
  amountClass: string;
  action: string;
  onAction: (s: Settlement) => Promise<boolean>;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  return (
    <section>
      <h2 className="mb-3 text-sm font-semibold text-fg">{title}</h2>
      {items.length === 0 ? (
        <div className="flex items-center gap-2.5 rounded-xl border border-dashed border-line-strong px-4 py-4 text-sm text-muted">
          <FiCheckCircle className="text-pos" aria-hidden="true" /> {empty}
        </div>
      ) : (
        <motion.ul variants={listVariants} initial="hidden" animate="show" className="card divide-y divide-line">
          {items.map((s) => {
            const person = personOf(s);
            const key = `${s.fromId}-${s.toId}`;
            return (
              <motion.li key={key} variants={itemVariants} className="flex items-center gap-3 px-4 py-3.5">
                <Avatar name={person.name} seed={person.id} size="sm" />
                <span className="min-w-0 flex-1 truncate text-sm font-medium text-fg">{person.name}</span>
                <span className={`tnum text-sm font-semibold ${amountClass}`}>{formatINR(s.amount)}</span>
                <Button
                  size="sm"
                  variant="soft"
                  loading={busy === key}
                  onClick={async () => {
                    setBusy(key);
                    await onAction(s);
                    setBusy(null);
                  }}
                >
                  {action}
                </Button>
              </motion.li>
            );
          })}
        </motion.ul>
      )}
    </section>
  );
}

function OtherPayment({
  members,
  meId,
  nameOf,
  onRecord,
}: {
  members: Member[];
  meId: string;
  nameOf: (id: string) => string;
  onRecord: Props["onRecord"];
}) {
  const others = members.filter((m) => m.userId !== meId);
  const [fromId, setFromId] = useState(meId);
  const [toId, setToId] = useState(others[0]?.userId ?? "");
  const [amountText, setAmountText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const amount = parseAmount(amountText);
    if (!fromId || !toId) return setError("Choose who paid and who received it.");
    if (fromId === toId) return setError("Pick two different people.");
    if (amount === null) return setError("Enter an amount between ₹0.01 and ₹1,00,00,000.");
    setSaving(true);
    const ok = await onRecord(fromId, toId, amount);
    setSaving(false);
    if (ok) setAmountText("");
  };

  if (members.length < 2) {
    return (
      <section className="card p-5 text-sm leading-6 text-muted sm:p-6">
        Add someone to this group to start recording payments.
      </section>
    );
  }

  return (
    <section className="card h-fit p-5 sm:p-6">
      <h2 className="font-semibold text-fg">Record a payment</h2>
      <p className="mt-1 text-sm leading-6 text-muted">
        For any amount, between any two people in the group. Useful when someone pays back part of what they owe.
      </p>
      <form onSubmit={submit} className="mt-5 space-y-4" noValidate>
        <div className="grid grid-cols-2 gap-3">
          <Select label="Who paid" value={fromId} onChange={(e) => setFromId(e.target.value)}>
            {members.map((m) => (
              <option key={m.userId} value={m.userId}>
                {nameOf(m.userId)}
              </option>
            ))}
          </Select>
          <Select label="To whom" value={toId} onChange={(e) => setToId(e.target.value)}>
            {members.map((m) => (
              <option key={m.userId} value={m.userId}>
                {nameOf(m.userId)}
              </option>
            ))}
          </Select>
        </div>
        <Input
          label="Amount"
          prefix="₹"
          inputMode="decimal"
          placeholder="0.00"
          value={amountText}
          onChange={(e) => setAmountText(e.target.value)}
          className="tnum"
          error={error ?? undefined}
        />
        <Button type="submit" className="w-full" loading={saving}>
          {saving ? "Recording" : "Record payment"}
        </Button>
      </form>
    </section>
  );
}
