"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import clsx from "clsx";
import { FiArrowLeft, FiCheckSquare, FiList, FiPieChart, FiPlus, FiSettings, FiUserPlus, FiUsers } from "react-icons/fi";

import ProtectedRoute from "@/components/ProtectedRoute";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ToastProvider";
import { useConfirm } from "@/components/providers/ConfirmProvider";
import Button, { ButtonLink } from "@/components/ui/Button";
import { AvatarStack, hueOf } from "@/components/ui/Avatar";
import { AnimatedNumber, ToneIcon, toneText } from "@/components/ui/Money";
import { EmptyState, Skeleton } from "@/components/ui/Misc";
import { Tabs } from "@/components/ui/Tabs";
import ExpenseList from "@/components/expenses/ExpenseList";
import ExpenseFormModal from "@/components/expenses/ExpenseFormModal";
import BalancesPanel from "@/components/groups/BalancesPanel";
import SettleUpPanel from "@/components/groups/SettleUpPanel";
import ManageGroupModal from "@/components/groups/ManageGroupModal";
import InviteModal from "@/components/groups/InviteModal";
import { ApiError, api, errorMessage, isAbort } from "@/utils/api";
import { balanceText, formatINR, sumAmounts, toneOf } from "@/utils/money";
import { useStoredBoolean } from "@/utils/hooks";
import { EASE_OUT } from "@/utils/motion";
import type { Expense, GroupDetail, Settlement, SettlementsResponse } from "@/utils/types";

type Tab = "balances" | "expenses" | "settle";

export default function GroupPage() {
  return (
    <ProtectedRoute>
      <GroupView />
    </ProtectedRoute>
  );
}

function GroupView() {
  const params = useParams();
  const groupId = params?.id as string;
  const { user } = useAuth();
  const meId = user?.id ?? "";
  const toast = useToast();
  const confirm = useConfirm();

  const [group, setGroup] = useState<GroupDetail | null>(null);
  const [money, setMoney] = useState<SettlementsResponse | null>(null);
  const [error, setError] = useState<{ status: number; message: string } | null>(null);
  const [tab, setTab] = useState<Tab>("balances");
  const [simplify, setSimplify] = useStoredBoolean("simplifyDebts", true);
  // The form keeps its expense while closing, so the title does not flicker
  const [formOpen, setFormOpen] = useState(false);
  const [formExpense, setFormExpense] = useState<Expense | null>(null);
  const openAdd = () => {
    setFormExpense(null);
    setFormOpen(true);
  };
  const openEdit = (e: Expense) => {
    setFormExpense(e);
    setFormOpen(true);
  };
  const [managing, setManaging] = useState(false);
  const [inviting, setInviting] = useState(false);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      try {
        const [g, s] = await Promise.all([
          api.get<GroupDetail>(`/groups/${groupId}`, signal),
          api.get<SettlementsResponse>(`/groups/${groupId}/settlements`, signal),
        ]);
        setGroup(g);
        setMoney(s);
        setError(null);
      } catch (err) {
        if (isAbort(err)) return;
        setError({
          status: err instanceof ApiError ? err.status : 0,
          message: errorMessage(err, "Could not load this group."),
        });
      }
    },
    [groupId]
  );

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const settlements: Settlement[] = useMemo(() => {
    const list = (simplify ? money?.settlementsSimplified : money?.settlementsRaw) ?? [];
    return list.filter((s) => s.amount >= 0.01);
  }, [money, simplify]);

  const myBalance = money?.balances.find((b) => b.userId === meId)?.balance ?? 0;
  const tone = toneOf(myBalance);
  const spending = useMemo(
    () => sumAmounts((group?.expenses ?? []).filter((e) => !e.isPayment).map((e) => e.amount)),
    [group]
  );
  const expenseCount = (group?.expenses ?? []).filter((e) => !e.isPayment).length;

  const recordPayment = async (fromId: string, toId: string, amount: number) => {
    const nameOf = (id: string) =>
      id === meId ? "you" : group?.members.find((m) => m.userId === id)?.user?.name ?? "them";
    const ok = await confirm({
      title: "Record this payment?",
      message: `${nameOf(fromId).replace(/^you$/, "You")} paid ${nameOf(toId)} ${formatINR(amount)}. Balances will update for everyone in the group.`,
      confirmLabel: "Record payment",
    });
    if (!ok) return false;
    try {
      await api.post(`/groups/${groupId}/record-payment`, { fromId, toId, amount });
      toast.success("Payment recorded. Balances are up to date.");
      await load();
      return true;
    } catch (err) {
      toast.error(errorMessage(err, "Could not record the payment."));
      return false;
    }
  };

  const deleteExpense = async (e: Expense) => {
    const ok = await confirm({
      title: e.isPayment ? "Delete this payment?" : `Delete "${e.description}"?`,
      message: "Balances will be worked out again without it. This cannot be undone.",
      confirmLabel: "Delete",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await api.del(`/expenses/${e.id}`);
      toast.success(e.isPayment ? "Payment deleted." : "Expense deleted.");
      await load();
    } catch (err) {
      toast.error(errorMessage(err, "Could not delete it."));
    }
  };

  if (error && !group) {
    return (
      <div className="page">
        <EmptyState
          icon={<FiUsers />}
          title={error.status === 404 ? "Group not found" : "This group did not load"}
          action={
            error.status === 404 ? (
              <ButtonLink href="/groups" variant="secondary">
                Back to your groups
              </ButtonLink>
            ) : (
              <Button variant="secondary" onClick={() => load()}>
                Try again
              </Button>
            )
          }
        >
          {error.status === 404
            ? "It may have been deleted, or you are not a member of it any more."
            : error.message}
        </EmptyState>
      </div>
    );
  }

  if (!group || !money) return <GroupSkeleton />;

  const people = group.members.map((m) => ({ id: m.userId, name: m.user?.name }));
  const sortedExpenses = [...group.expenses].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  return (
    <div className="page">
      <Link
        href="/groups"
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-fg"
      >
        <FiArrowLeft /> All groups
      </Link>

      {/* Header */}
      <header className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <span
            aria-hidden="true"
            className="avatar flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-2xl font-semibold"
            style={{ "--h": hueOf(group.id) } as React.CSSProperties}
          >
            {group.name.trim().charAt(0).toUpperCase() || "G"}
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-2xl font-semibold tracking-tight text-fg sm:text-3xl">{group.name}</h1>
            <div className="mt-1.5 flex items-center gap-2.5">
              <AvatarStack people={people} max={5} size="xs" />
              <span className="text-sm text-muted">
                {group.members.length} {group.members.length === 1 ? "member" : "members"}
              </span>
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" icon={<FiUserPlus />} onClick={() => setInviting(true)}>
            Invite
          </Button>
          <Button variant="secondary" icon={<FiSettings />} onClick={() => setManaging(true)}>
            Manage
          </Button>
          <span className="hidden sm:contents">
            <Button icon={<FiPlus />} onClick={openAdd}>
              Add expense
            </Button>
          </span>
        </div>
      </header>

      {/* Your balance */}
      <motion.section
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: EASE_OUT, delay: 0.05 }}
        className="card relative mt-8 overflow-hidden p-5 sm:p-6"
      >
        <div
          aria-hidden="true"
          className={clsx(
            "pointer-events-none absolute -top-24 -right-16 h-56 w-56 rounded-full opacity-60 blur-3xl transition-colors duration-700",
            tone === "pos" ? "bg-pos-soft" : tone === "neg" ? "bg-neg-soft" : "bg-brand-soft"
          )}
        />
        <div className="relative grid gap-6 sm:grid-cols-[1fr_auto] sm:items-end">
          <div>
            <div className="text-sm font-medium text-muted">Your balance in this group</div>
            <div className={clsx("mt-2 flex items-center gap-2.5", toneText[tone])}>
              <span
                className={clsx(
                  "flex h-9 w-9 items-center justify-center rounded-full",
                  tone === "pos" ? "bg-pos-soft" : tone === "neg" ? "bg-neg-soft" : "bg-surface-2"
                )}
              >
                <ToneIcon tone={tone} />
              </span>
              <AnimatedNumber value={Math.abs(myBalance)} className="text-3xl font-semibold tracking-tight sm:text-4xl" />
            </div>
            <p className={clsx("mt-2 text-sm font-medium", toneText[tone])}>{balanceText(myBalance, "you")}</p>
          </div>
          <dl className="flex gap-8 text-sm sm:text-right">
            <div>
              <dt className="text-muted">Group spending</dt>
              <dd className="tnum mt-0.5 font-semibold text-fg">{formatINR(spending)}</dd>
            </div>
            <div>
              <dt className="text-muted">Expenses</dt>
              <dd className="tnum mt-0.5 font-semibold text-fg">{expenseCount}</dd>
            </div>
          </dl>
        </div>
        {tone === "neg" && (
          <Button variant="soft" size="sm" className="relative mt-5" onClick={() => setTab("settle")}>
            Settle up
          </Button>
        )}
      </motion.section>

      {group.members.length === 1 && (
        <motion.section
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: EASE_OUT, delay: 0.1 }}
          className="mt-4 flex flex-col gap-4 rounded-2xl border border-dashed border-line-strong p-5 sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex items-start gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
              <FiUsers aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-fg">It is just you here so far</h2>
              <p className="mt-0.5 text-sm text-muted">Send friends a link. They can join in a few taps, even without an account yet.</p>
            </div>
          </div>
          <Button icon={<FiUserPlus />} onClick={() => setInviting(true)} className="shrink-0">
            Invite friends
          </Button>
        </motion.section>
      )}

      {/* Tabs */}
      <div className="mt-8">
        <Tabs
          layoutId="group-tabs"
          value={tab}
          onChange={setTab}
          items={[
            { id: "balances", label: "Balances", icon: <FiPieChart /> },
            {
              id: "expenses",
              label: "Expenses",
              icon: <FiList />,
              badge: (
                <span className="tnum rounded-full bg-surface-2 px-1.5 py-0.5 text-[11px] text-muted">
                  {group.expenses.length}
                </span>
              ),
            },
            { id: "settle", label: "Settle up", icon: <FiCheckSquare /> },
          ]}
        />
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={tab}
            role="tabpanel"
            id={`panel-${tab}`}
            aria-labelledby={`tab-${tab}`}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.25, ease: EASE_OUT }}
            className="pt-6"
          >
            {tab === "balances" && (
              <BalancesPanel
                balances={money.balances}
                settlements={settlements}
                simplify={simplify}
                onSimplifyChange={setSimplify}
                meId={meId}
                onRecord={(s) => recordPayment(s.fromId, s.toId, s.amount)}
              />
            )}
            {tab === "expenses" &&
              (sortedExpenses.length === 0 ? (
                <EmptyState
                  icon={<FiList />}
                  title="No expenses yet"
                  action={
                    <Button icon={<FiPlus />} onClick={openAdd}>
                      Add the first one
                    </Button>
                  }
                >
                  Add what someone paid for, choose who it was for, and the balances work themselves out.
                </EmptyState>
              ) : (
                <ExpenseList
                  expenses={sortedExpenses}
                  meId={meId}
                  members={group.members}
                  onEdit={openEdit}
                  onDelete={deleteExpense}
                />
              ))}
            {tab === "settle" && (
              <SettleUpPanel settlements={settlements} members={group.members} meId={meId} onRecord={recordPayment} />
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Phone: floating add button above the tab bar */}
      <motion.button
        type="button"
        onClick={openAdd}
        aria-label="Add expense"
        initial={{ scale: 0.6, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 420, damping: 26, delay: 0.2 }}
        whileTap={{ scale: 0.92 }}
        className="fixed right-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-40 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand text-on-brand shadow-[0_12px_28px_-8px_var(--brand-glow)] sm:hidden"
      >
        <FiPlus size={24} />
      </motion.button>

      <ExpenseFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        expense={formExpense}
        groupId={group.id}
        onSaved={(_, mode) => {
          toast.success(mode === "created" ? "Expense added." : "Changes saved.");
          if (mode === "created") setTab("expenses");
          load();
        }}
      />

      <InviteModal open={inviting} onClose={() => setInviting(false)} groupId={group.id} groupName={group.name} />

      <ManageGroupModal
        open={managing}
        onClose={() => setManaging(false)}
        onInvite={() => {
          setManaging(false);
          setInviting(true);
        }}
        group={group}
        balances={money.balances}
        meId={meId}
        onChanged={() => load()}
      />
    </div>
  );
}

function GroupSkeleton() {
  return (
    <div className="page" aria-busy="true" aria-label="Loading group">
      <Skeleton className="mb-6 h-4 w-24" />
      <div className="flex items-center gap-4">
        <Skeleton className="h-14 w-14 rounded-2xl" />
        <div className="space-y-2">
          <Skeleton className="h-7 w-48" />
          <Skeleton className="h-4 w-28" />
        </div>
      </div>
      <Skeleton className="mt-8 h-40 rounded-2xl" />
      <Skeleton className="mt-8 h-11 w-80 max-w-full" />
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-64 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
      </div>
    </div>
  );
}
