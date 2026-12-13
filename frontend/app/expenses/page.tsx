"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { FiAlertTriangle, FiCreditCard, FiPlus } from "react-icons/fi";

import ProtectedRoute from "@/components/ProtectedRoute";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ToastProvider";
import { useConfirm } from "@/components/providers/ConfirmProvider";
import Button from "@/components/ui/Button";
import { AnimatedNumber } from "@/components/ui/Money";
import { EmptyState, PageHeader, Skeleton } from "@/components/ui/Misc";
import { Segmented } from "@/components/ui/Tabs";
import ExpenseList from "@/components/expenses/ExpenseList";
import ExpenseFormModal from "@/components/expenses/ExpenseFormModal";
import { api, errorMessage, isAbort } from "@/utils/api";
import { formatINR, sumAmounts } from "@/utils/money";
import { EASE_OUT, itemVariants, listVariants } from "@/utils/motion";
import type { Expense, GroupSummary } from "@/utils/types";

type Filter = "all" | "personal" | "groups";

export default function ExpensesPage() {
  return (
    <ProtectedRoute>
      <ExpensesView />
    </ProtectedRoute>
  );
}

function ExpensesView() {
  const { user } = useAuth();
  const meId = user?.id ?? "";
  const toast = useToast();
  const confirm = useConfirm();

  const [expenses, setExpenses] = useState<Expense[] | null>(null);
  const [groups, setGroups] = useState<GroupSummary[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [formOpen, setFormOpen] = useState(false);
  const [formExpense, setFormExpense] = useState<Expense | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    try {
      const [list, groupList] = await Promise.all([
        api.get<Expense[]>("/expenses", signal),
        api.get<GroupSummary[]>("/groups", signal),
      ]);
      setExpenses(list);
      setGroups(groupList);
      setError(null);
    } catch (err) {
      if (!isAbort(err)) setError(errorMessage(err, "Could not load your expenses."));
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  // Payments are money moving between people, not spending, so they are
  // listed but left out of the totals.
  const stats = useMemo(() => {
    const spend = (expenses ?? []).filter((e) => !e.isPayment);
    const personal = spend.filter((e) => !e.groupId);
    const inGroups = spend.filter((e) => !!e.groupId);
    const byGroup = new Map<string, { name: string; total: number }>();
    for (const e of inGroups) {
      const key = e.groupId!;
      const entry = byGroup.get(key) ?? { name: e.group?.name ?? "Group", total: 0 };
      entry.total = sumAmounts([entry.total, e.amount]);
      byGroup.set(key, entry);
    }
    return {
      total: sumAmounts(spend.map((e) => e.amount)),
      personal: sumAmounts(personal.map((e) => e.amount)),
      groups: sumAmounts(inGroups.map((e) => e.amount)),
      byGroup: [...byGroup.entries()].map(([id, v]) => ({ id, ...v })).sort((a, b) => b.total - a.total),
    };
  }, [expenses]);

  const visible = useMemo(() => {
    const list = expenses ?? [];
    if (filter === "personal") return list.filter((e) => !e.groupId);
    if (filter === "groups") return list.filter((e) => !!e.groupId);
    return list;
  }, [expenses, filter]);

  const openAdd = () => {
    setFormExpense(null);
    setFormOpen(true);
  };

  const openEdit = (e: Expense) => {
    setFormExpense(e);
    setFormOpen(true);
  };

  const remove = async (e: Expense) => {
    const ok = await confirm({
      title: e.isPayment ? "Delete this payment?" : `Delete "${e.description}"?`,
      message: e.groupId
        ? "The group balances will be worked out again without it. This cannot be undone."
        : "This cannot be undone.",
      confirmLabel: "Delete",
      tone: "danger",
    });
    if (!ok) return;
    try {
      await api.del(`/expenses/${e.id}`);
      setExpenses((list) => (list ?? []).filter((x) => x.id !== e.id));
      toast.success(e.isPayment ? "Payment deleted." : "Expense deleted.");
    } catch (err) {
      toast.error(errorMessage(err, "Could not delete it."));
    }
  };

  const maxGroup = stats.byGroup[0]?.total || 1;

  return (
    <div className="page">
      <PageHeader
        title="Expenses"
        description="Everything you paid for, on your own and in groups."
        actions={
          <Button icon={<FiPlus />} onClick={openAdd}>
            Add expense
          </Button>
        }
      />

      {error ? (
        <EmptyState
          icon={<FiAlertTriangle />}
          title="Your expenses did not load"
          action={
            <Button variant="secondary" onClick={() => load()}>
              Try again
            </Button>
          }
        >
          {error}
        </EmptyState>
      ) : expenses === null ? (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-24 rounded-2xl" />
            ))}
          </div>
          <Skeleton className="mt-8 h-72 rounded-2xl" />
        </>
      ) : (
        <>
          <motion.div variants={listVariants} initial="hidden" animate="show" className="grid gap-3 sm:grid-cols-3">
            <StatTile label="You paid in total" value={stats.total} strong />
            <StatTile label="On your own" value={stats.personal} />
            <StatTile label="In groups" value={stats.groups} />
          </motion.div>

          <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_300px]">
            <div className="min-w-0">
              <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
                <Segmented
                  layoutId="expense-filter"
                  label="Show"
                  value={filter}
                  onChange={setFilter}
                  items={[
                    { id: "all", label: "All" },
                    { id: "personal", label: "Personal" },
                    { id: "groups", label: "Groups" },
                  ]}
                />
                <span className="text-xs text-subtle">
                  {visible.length} {visible.length === 1 ? "entry" : "entries"}
                </span>
              </div>

              {visible.length === 0 ? (
                <EmptyState
                  icon={<FiCreditCard />}
                  title={filter === "all" ? "Nothing here yet" : `No ${filter === "personal" ? "personal" : "group"} expenses`}
                  action={
                    <Button icon={<FiPlus />} onClick={openAdd}>
                      Add an expense
                    </Button>
                  }
                >
                  Expenses you pay for show up here, newest first.
                </EmptyState>
              ) : (
                <ExpenseList expenses={visible} meId={meId} showGroup onEdit={openEdit} onDelete={remove} />
              )}
            </div>

            <aside className="h-fit space-y-4 lg:sticky lg:top-24">
              <section className="card p-5">
                <h2 className="text-sm font-semibold text-fg">By group</h2>
                {stats.byGroup.length === 0 ? (
                  <p className="mt-2 text-sm leading-6 text-muted">
                    When you pay for something in a group, you will see the totals here.
                  </p>
                ) : (
                  <ul className="mt-4 space-y-4">
                    {stats.byGroup.map((g, i) => (
                      <li key={g.id}>
                        <div className="flex items-baseline justify-between gap-3 text-sm">
                          <span className="truncate text-fg">{g.name}</span>
                          <span className="tnum shrink-0 font-medium text-fg">{formatINR(g.total)}</span>
                        </div>
                        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-surface-2">
                          <motion.div
                            className="h-full rounded-full bg-brand"
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.max(4, (g.total / maxGroup) * 100)}%` }}
                            transition={{ duration: 0.9, ease: EASE_OUT, delay: 0.1 + i * 0.06 }}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <p className="px-1 text-xs leading-5 text-subtle">
                Payments you record when settling up are listed, but they are not counted as spending.
              </p>
            </aside>
          </div>
        </>
      )}

      <ExpenseFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        expense={formExpense}
        groups={groups.map((g) => ({ id: g.id, name: g.name }))}
        onSaved={(_, mode) => {
          toast.success(mode === "created" ? "Expense added." : "Changes saved.");
          load();
        }}
      />
    </div>
  );
}

function StatTile({ label, value, strong }: { label: string; value: number; strong?: boolean }) {
  return (
    <motion.div variants={itemVariants} className="card p-5">
      <div className="text-xs font-medium text-muted">{label}</div>
      <AnimatedNumber
        value={value}
        className={strong ? "mt-1.5 block text-2xl font-semibold text-fg" : "mt-1.5 block text-xl font-semibold text-fg"}
      />
    </motion.div>
  );
}
