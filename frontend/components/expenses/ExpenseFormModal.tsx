"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import clsx from "clsx";
import { FiCheck } from "react-icons/fi";

import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import Input, { Select } from "@/components/ui/Input";
import Avatar from "@/components/ui/Avatar";
import { Segmented } from "@/components/ui/Tabs";
import { Notice, Skeleton } from "@/components/ui/Misc";
import { useAuth } from "@/context/AuthContext";
import { api, errorMessage } from "@/utils/api";
import {
  detectEqualSplit,
  formatINR,
  fromPaise,
  parseAmount,
  splitEqually,
  toPaise,
} from "@/utils/money";
import { SITE } from "@/utils/site";
import { EASE_OUT } from "@/utils/motion";
import type { Expense, GroupDetail, Member } from "@/utils/types";

type Props = {
  open: boolean;
  onClose: () => void;
  onSaved: (expense: Expense, mode: "created" | "updated") => void;
  /** Edit this expense instead of adding a new one. */
  expense?: Expense | null;
  /** Add to this group (group page). */
  groupId?: string;
  /** Let the person choose where the expense goes (expenses page). */
  groups?: { id: string; name: string }[];
};

const FORM_ID = "expense-form";

export default function ExpenseFormModal(props: Props) {
  const editing = !!props.expense;
  return (
    <Modal
      open={props.open}
      onClose={props.onClose}
      title={editing ? "Edit expense" : "Add an expense"}
      size="md"
    >
      <ExpenseForm {...props} />
    </Modal>
  );
}

type SplitMode = "equal" | "exact";

function ExpenseForm({ onClose, onSaved, expense, groupId, groups }: Props) {
  const { user } = useAuth();
  const meId = user?.id ?? "";
  const editing = !!expense;

  const [target, setTarget] = useState<string>(expense?.groupId ?? groupId ?? "personal");
  const isGroup = target !== "personal";

  const [description, setDescription] = useState(expense?.description ?? "");
  const [amountText, setAmountText] = useState(expense ? String(expense.amount) : "");
  const [paidById, setPaidById] = useState(expense?.paidById ?? meId);

  const initialShares = (expense?.expenseShare ?? []).map((s) => ({ userId: s.userId, amount: s.amount }));
  const equalIds = expense ? detectEqualSplit(initialShares) : null;
  const [mode, setMode] = useState<SplitMode>(expense && !equalIds && initialShares.length > 0 ? "exact" : "equal");
  const [included, setIncluded] = useState<Set<string> | null>(equalIds ? new Set(equalIds) : null);
  const [exact, setExact] = useState<Record<string, string>>(() =>
    Object.fromEntries(initialShares.map((s) => [s.userId, s.amount > 0 ? String(s.amount) : ""]))
  );

  const [members, setMembers] = useState<Member[] | null>(null);
  const [membersError, setMembersError] = useState<string | null>(null);
  const [errors, setErrors] = useState<{ description?: string; amount?: string; split?: string }>({});
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Load the members of the chosen group
  useEffect(() => {
    if (!isGroup) {
      setMembers(null);
      return;
    }
    const controller = new AbortController();
    setMembers(null);
    setMembersError(null);
    api
      .get<GroupDetail>(`/groups/${target}`, controller.signal)
      .then((g) => {
        setMembers(g.members);
        // New expense: everyone is included. Editing: keep the saved split.
        setIncluded((prev) => (editing && prev ? prev : new Set(g.members.map((m) => m.userId))));
        setPaidById((prev) => (g.members.some((m) => m.userId === prev) ? prev : g.members[0]?.userId ?? meId));
      })
      .catch((err) => {
        if (!controller.signal.aborted) setMembersError(errorMessage(err, "Could not load the group members."));
      });
    return () => controller.abort();
  }, [isGroup, target, meId, editing]);

  const amount = parseAmount(amountText);
  const memberName = (m: Member) => (m.userId === meId ? "You" : m.user?.name ?? "Member");

  const includedIds = useMemo(
    () => (members ?? []).map((m) => m.userId).filter((id) => included?.has(id)),
    [members, included]
  );
  const equalShares = amount && includedIds.length ? splitEqually(amount, includedIds) : [];
  const perPerson = equalShares.length ? equalShares[equalShares.length - 1].amount : 0;

  const exactTotalPaise = (members ?? []).reduce((sum, m) => {
    const v = parseAmount(exact[m.userId] ?? "");
    return sum + (v ? toPaise(v) : 0);
  }, 0);
  const remainingPaise = amount ? toPaise(amount) - exactTotalPaise : 0;

  const toggle = (id: string) =>
    setIncluded((prev) => {
      const next = new Set(prev ?? []);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    const nextErrors: typeof errors = {};
    const desc = description.trim();
    if (!desc) nextErrors.description = "What was it for?";
    else if (desc.length > 200) nextErrors.description = "Please keep it under 200 characters.";
    if (amount === null) nextErrors.amount = "Enter an amount between ₹0.01 and ₹1,00,00,000.";

    let shares: { userId: string; amount: number }[] | undefined;
    if (isGroup && amount !== null) {
      if (!members) nextErrors.split = "Members are still loading.";
      else if (mode === "equal") {
        if (includedIds.length === 0) nextErrors.split = "Pick at least one person to split with.";
        else shares = splitEqually(amount, includedIds);
      } else {
        const bad = members.find((m) => (exact[m.userId] ?? "").trim() !== "" && parseAmount(exact[m.userId]) === null);
        if (bad) nextErrors.split = `Check the amount for ${memberName(bad)}.`;
        else if (remainingPaise !== 0)
          nextErrors.split =
            remainingPaise > 0
              ? `${formatINR(fromPaise(remainingPaise))} still needs to be assigned to someone.`
              : `The amounts are ${formatINR(fromPaise(-remainingPaise))} more than the total.`;
        else
          shares = members
            .map((m) => ({ userId: m.userId, amount: parseAmount(exact[m.userId] ?? "") ?? 0 }))
            .filter((s) => s.amount > 0);
      }
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || amount === null) return;

    setSaving(true);
    try {
      let saved: Expense;
      if (editing && expense) {
        saved = await api.patch<Expense>(`/expenses/${expense.id}`, {
          description: desc,
          amount,
          ...(isGroup ? { paidById, shares } : {}),
        });
      } else {
        saved = await api.post<Expense>("/expenses", {
          description: desc,
          amount,
          ...(isGroup ? { groupId: target, paidById, shares } : {}),
        });
      }
      onSaved(saved, editing ? "updated" : "created");
      onClose();
    } catch (err) {
      setServerError(errorMessage(err, "Could not save the expense. Please try again."));
      setSaving(false);
    }
  };

  return (
    <form id={FORM_ID} onSubmit={submit} noValidate className="space-y-5">
      {groups && !editing && (
        <Select label="Where does it go?" value={target} onChange={(e) => setTarget(e.target.value)}>
          <option value="personal">Just me (personal)</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>
              {g.name}
            </option>
          ))}
        </Select>
      )}

      <div className="grid gap-4 sm:grid-cols-[1fr_170px]">
        <Input
          label="Description"
          placeholder="Dinner, cab, groceries"
          maxLength={200}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          error={errors.description}
          data-autofocus
        />
        <Input
          label="Amount"
          prefix="₹"
          inputMode="decimal"
          placeholder="0.00"
          value={amountText}
          onChange={(e) => setAmountText(e.target.value)}
          error={errors.amount}
          className="tnum font-medium"
        />
      </div>

      {isGroup && (
        <>
          {membersError ? (
            <Notice tone="error">{membersError}</Notice>
          ) : !members ? (
            <div className="space-y-3">
              <Skeleton className="h-11 w-full rounded-xl" />
              <Skeleton className="h-32 w-full rounded-xl" />
            </div>
          ) : (
            <>
              <Select label="Paid by" value={paidById} onChange={(e) => setPaidById(e.target.value)}>
                {members.map((m) => (
                  <option key={m.userId} value={m.userId}>
                    {memberName(m)}
                  </option>
                ))}
              </Select>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium text-fg">Split</span>
                  <Segmented
                    layoutId="split-mode"
                    size="sm"
                    label="How to split"
                    value={mode}
                    onChange={(m) => {
                      setMode(m);
                      setErrors((er) => ({ ...er, split: undefined }));
                    }}
                    items={[
                      { id: "equal", label: "Equally" },
                      { id: "exact", label: "Exact amounts" },
                    ]}
                  />
                </div>

                <AnimatePresence mode="wait" initial={false}>
                  {mode === "equal" ? (
                    <motion.div
                      key="equal"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2, ease: EASE_OUT }}
                    >
                      <div className="mb-2 flex items-center justify-between text-xs text-muted">
                        <span>
                          {includedIds.length === 0
                            ? "Nobody selected"
                            : amount
                              ? `${formatINR(perPerson)} each for ${includedIds.length} ${includedIds.length === 1 ? "person" : "people"}`
                              : `${includedIds.length} ${includedIds.length === 1 ? "person" : "people"} selected`}
                        </span>
                        <button
                          type="button"
                          className="font-medium text-brand hover:underline"
                          onClick={() =>
                            setIncluded(
                              includedIds.length === members.length ? new Set() : new Set(members.map((m) => m.userId))
                            )
                          }
                        >
                          {includedIds.length === members.length ? "Clear all" : "Select all"}
                        </button>
                      </div>
                      <ul className="grid gap-1.5 sm:grid-cols-2">
                        {members.map((m) => {
                          const on = included?.has(m.userId) ?? false;
                          return (
                            <li key={m.userId}>
                              <button
                                type="button"
                                role="checkbox"
                                aria-checked={on}
                                onClick={() => toggle(m.userId)}
                                className={clsx(
                                  "flex w-full items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left text-sm transition-[background-color,border-color] duration-200 active:scale-[0.98]",
                                  on ? "border-brand/40 bg-brand-soft" : "border-line hover:bg-surface-2"
                                )}
                              >
                                <Avatar name={m.user?.name} seed={m.userId} size="xs" />
                                <span className="min-w-0 flex-1 truncate font-medium text-fg">{memberName(m)}</span>
                                <span
                                  className={clsx(
                                    "flex h-5 w-5 items-center justify-center rounded-md border transition-colors",
                                    on ? "border-brand bg-brand text-on-brand" : "border-line-strong"
                                  )}
                                >
                                  {on && <FiCheck size={12} />}
                                </span>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="exact"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.2, ease: EASE_OUT }}
                      className="space-y-2"
                    >
                      {members.map((m) => (
                        <div key={m.userId} className="flex items-center gap-3">
                          <Avatar name={m.user?.name} seed={m.userId} size="xs" />
                          <span className="min-w-0 flex-1 truncate text-sm font-medium text-fg">{memberName(m)}</span>
                          <Input
                            aria-label={`Amount for ${memberName(m)}`}
                            prefix="₹"
                            inputMode="decimal"
                            placeholder="0"
                            value={exact[m.userId] ?? ""}
                            onChange={(e) => setExact((x) => ({ ...x, [m.userId]: e.target.value }))}
                            wrapperClassName="w-32 sm:w-36"
                            className="tnum h-10 text-right"
                          />
                        </div>
                      ))}
                      <div
                        className={clsx(
                          "tnum rounded-lg px-3 py-2 text-xs font-medium",
                          !amount
                            ? "bg-surface-2 text-muted"
                            : remainingPaise === 0
                              ? "bg-pos-soft text-pos"
                              : remainingPaise > 0
                                ? "bg-warn-soft text-warn"
                                : "bg-neg-soft text-neg"
                        )}
                      >
                        {!amount
                          ? "Enter the total first, then each person's part."
                          : remainingPaise === 0
                            ? "Adds up to the total."
                            : remainingPaise > 0
                              ? `${formatINR(fromPaise(remainingPaise))} left to assign`
                              : `${formatINR(fromPaise(-remainingPaise))} over the total`}
                      </div>
                      <p className="text-xs text-subtle">Leave someone at zero if they were not part of it.</p>
                    </motion.div>
                  )}
                </AnimatePresence>
                {errors.split && (
                  <p role="alert" className="text-sm text-neg">
                    {errors.split}
                  </p>
                )}
              </div>
            </>
          )}
          {!editing && (
            <p className="text-xs leading-5 text-subtle">
              While Depense is in beta, each person can add up to {SITE.dailyGroupLimit} group entries a day.
            </p>
          )}
        </>
      )}

      {serverError && <Notice tone="error">{serverError}</Notice>}

      <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose} disabled={saving}>
          Cancel
        </Button>
        <Button type="submit" loading={saving} disabled={isGroup && !members}>
          {saving ? "Saving" : editing ? "Save changes" : "Add expense"}
        </Button>
      </div>
    </form>
  );
}
