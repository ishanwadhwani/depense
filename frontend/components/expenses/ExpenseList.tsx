"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import clsx from "clsx";
import { FiChevronDown, FiEdit2, FiRepeat, FiTrash2, FiUser } from "react-icons/fi";

import Avatar from "@/components/ui/Avatar";
import Button from "@/components/ui/Button";
import { Collapse } from "@/components/ui/Misc";
import { toneText } from "@/components/ui/Money";
import { formatINR, toneOf } from "@/utils/money";
import { groupByDay, timeLabel } from "@/utils/dates";
import { EASE_OUT } from "@/utils/motion";
import type { Expense, Member } from "@/utils/types";

type Props = {
  expenses: Expense[];
  meId: string;
  /** Current group members, so people left out of a split show "Not involved". */
  members?: Member[];
  /** Show which group each expense belongs to (expenses page). */
  showGroup?: boolean;
  onEdit?: (e: Expense) => void;
  onDelete?: (e: Expense) => void;
};

const nameOf = (u: { id?: string; name?: string } | null | undefined, meId: string, fallback = "Someone") =>
  u?.id && u.id === meId ? "You" : u?.name || fallback;

/** "You paid Priya", "Rahul paid you" */
export function paymentTitle(e: Expense, meId: string) {
  const from = nameOf(e.paidBy as { id?: string; name?: string }, meId);
  const share = e.expenseShare?.[0];
  const toUser = share?.user ? { id: share.userId, name: share.user.name } : { id: share?.userId };
  const to = nameOf(toUser, meId).replace(/^You$/, "you");
  return `${from} paid ${to}`;
}

/** What this entry means for you, in a few words, plus its tone. */
export function yourPart(e: Expense, meId: string): { text: string; value: number | null } {
  const paidByMe = (e.paidById ?? e.paidBy?.id) === meId;
  if (!e.groupId && !e.group) return { text: "personal", value: null };
  const myShare = e.expenseShare?.find((s) => s.userId === meId)?.amount ?? 0;
  if (e.isPayment) {
    if (paidByMe) return { text: "you paid", value: e.amount };
    if (myShare > 0) return { text: "you received", value: -myShare };
    return { text: "not involved", value: null };
  }
  if (paidByMe) {
    const lent = Math.round((e.amount - myShare) * 100) / 100;
    return lent > 0 ? { text: `you lent ${formatINR(lent)}`, value: lent } : { text: "only you", value: null };
  }
  if (myShare > 0) return { text: `you borrowed ${formatINR(myShare)}`, value: -myShare };
  return { text: "not involved", value: null };
}

export default function ExpenseList({ expenses, meId, members, showGroup, onEdit, onDelete }: Props) {
  const [openId, setOpenId] = useState<string | null>(null);
  const days = groupByDay(expenses);

  return (
    <div className="space-y-6">
      {days.map((day) => (
        <section key={day.key} aria-label={day.label}>
          <h3 className="sticky top-16 z-10 -mx-1 mb-2 bg-bg/85 px-1 py-1.5 text-xs font-semibold tracking-wide text-subtle uppercase backdrop-blur">
            {day.label}
          </h3>
          <ul className="card divide-y divide-line overflow-hidden">
            <AnimatePresence initial={false}>
              {day.items.map((e) => (
                <motion.li
                  key={e.id}
                  layout="position"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.3, ease: EASE_OUT }}
                  className="overflow-hidden"
                >
                  <ExpenseRow
                    expense={e}
                    meId={meId}
                    members={members}
                    showGroup={showGroup}
                    open={openId === e.id}
                    onToggle={() => setOpenId((id) => (id === e.id ? null : e.id))}
                    onEdit={onEdit}
                    onDelete={onDelete}
                  />
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </section>
      ))}
    </div>
  );
}

function ExpenseRow({
  expense: e,
  meId,
  members,
  showGroup,
  open,
  onToggle,
  onEdit,
  onDelete,
}: {
  expense: Expense;
  meId: string;
  members?: Member[];
  showGroup?: boolean;
  open: boolean;
  onToggle: () => void;
  onEdit?: (e: Expense) => void;
  onDelete?: (e: Expense) => void;
}) {
  const payer = nameOf(e.paidBy as { id?: string; name?: string }, meId);
  const part = yourPart(e, meId);
  const tone = part.value === null ? "zero" : toneOf(part.value);
  const canChange = (e.paidById ?? e.paidBy?.id) === meId || e.createdById === meId;
  const isPersonal = !e.groupId && !e.group;
  const title = e.isPayment ? paymentTitle(e, meId) : e.description;

  // Everyone in the split, plus current members who were left out
  const shares = e.expenseShare ?? [];
  const rows = [
    ...shares.map((s) => ({
      id: s.userId,
      name: s.userId === meId ? "You" : s.user?.name || "Former member",
      avatar: s.user?.name || "?",
      amount: s.amount,
    })),
    ...(members ?? [])
      .filter((m) => !shares.some((s) => s.userId === m.userId))
      .map((m) => ({
        id: m.userId,
        name: m.userId === meId ? "You" : m.user?.name || "Member",
        avatar: m.user?.name || "?",
        amount: 0,
      })),
  ];
  const addedBy =
    e.createdById && e.createdById !== (e.paidById ?? e.paidBy?.id)
      ? e.createdById === meId
        ? "You"
        : members?.find((m) => m.userId === e.createdById)?.user?.name
      : null;

  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-surface-2/70 sm:px-5"
      >
        <span
          aria-hidden="true"
          className={clsx(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-base",
            e.isPayment ? "bg-pos-soft text-pos" : isPersonal ? "bg-surface-2 text-muted" : "bg-brand-soft text-brand"
          )}
        >
          {e.isPayment ? <FiRepeat /> : isPersonal ? <FiUser /> : e.description.trim().charAt(0).toUpperCase() || "?"}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-medium text-fg">{title}</span>
          <span className="block truncate text-xs text-muted">
            {e.isPayment ? "Payment" : isPersonal ? "Personal" : `${payer} paid`}
            {showGroup && e.group?.name ? ` · ${e.group.name}` : ""}
            {` · ${timeLabel(e.createdAt)}`}
          </span>
        </span>
        <span className="shrink-0 text-right">
          <span className="tnum block text-[15px] font-semibold text-fg">{formatINR(e.amount)}</span>
          <span className={clsx("tnum block text-xs", toneText[tone])}>{part.text}</span>
        </span>
        <FiChevronDown
          aria-hidden="true"
          className={clsx("hidden shrink-0 text-subtle transition-transform duration-300 sm:block", open && "rotate-180")}
        />
      </button>

      <Collapse open={open}>
        <div className="border-t border-dashed border-line bg-surface-2/40 px-4 pt-3 pb-4 sm:px-5">
          {!isPersonal && rows.length > 0 && (
            <ul className="space-y-1.5">
              {rows.map((r) => (
                <li key={r.id} className="flex items-center gap-2.5 text-sm">
                  <Avatar name={r.avatar} seed={r.id} size="xs" />
                  <span className="min-w-0 flex-1 truncate text-fg">{r.name}</span>
                  {r.amount > 0 ? (
                    <span className="tnum text-muted">{e.isPayment ? `received ${formatINR(r.amount)}` : formatINR(r.amount)}</span>
                  ) : (
                    <span className="text-xs text-subtle">Not involved</span>
                  )}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs text-subtle">
              {new Date(e.createdAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}
              {addedBy ? ` · added by ${addedBy}` : ""}
            </span>
            {canChange ? (
              <div className="flex gap-1.5">
                {!e.isPayment && onEdit && (
                  <Button size="sm" variant="secondary" icon={<FiEdit2 size={13} />} onClick={() => onEdit(e)}>
                    Edit
                  </Button>
                )}
                {onDelete && (
                  <Button size="sm" variant="danger-ghost" icon={<FiTrash2 size={13} />} onClick={() => onDelete(e)}>
                    Delete
                  </Button>
                )}
              </div>
            ) : (
              <span className="text-xs text-subtle">Only {payer === "Someone" ? "the payer" : payer} or whoever added it can change this.</span>
            )}
          </div>
        </div>
      </Collapse>
    </div>
  );
}
