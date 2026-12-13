"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { FiAlertTriangle, FiChevronRight, FiPlus, FiUsers } from "react-icons/fi";

import ProtectedRoute from "@/components/ProtectedRoute";
import { ButtonLink } from "@/components/ui/Button";
import Button from "@/components/ui/Button";
import { AvatarStack } from "@/components/ui/Avatar";
import { AnimatedNumber, BalanceBadge } from "@/components/ui/Money";
import { EmptyState, PageHeader, Skeleton } from "@/components/ui/Misc";
import { api, errorMessage, isAbort } from "@/utils/api";
import { timeAgo } from "@/utils/dates";
import { hueOf } from "@/components/ui/Avatar";
import { itemVariants, listVariants } from "@/utils/motion";
import { sumAmounts } from "@/utils/money";
import type { GroupSummary } from "@/utils/types";

export default function GroupsPage() {
  return (
    <ProtectedRoute>
      <GroupsView />
    </ProtectedRoute>
  );
}

function GroupsView() {
  const [groups, setGroups] = useState<GroupSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    setError(null);
    try {
      setGroups(await api.get<GroupSummary[]>("/groups", signal));
    } catch (err) {
      if (!isAbort(err)) setError(errorMessage(err, "Could not load your groups."));
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  const totals = useMemo(() => {
    const list = groups ?? [];
    return {
      getBack: sumAmounts(list.filter((g) => g.myBalance > 0).map((g) => g.myBalance)),
      owe: sumAmounts(list.filter((g) => g.myBalance < 0).map((g) => -g.myBalance)),
    };
  }, [groups]);

  return (
    <div className="page">
      <PageHeader
        title="Groups"
        description="Trips, flatmates, office lunches. Everything you share with other people lives here."
        actions={
          <ButtonLink href="/groups/create" icon={<FiPlus />}>
            New group
          </ButtonLink>
        }
      />

      {groups && groups.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="mb-8 grid grid-cols-2 gap-3 sm:max-w-lg"
        >
          <div className="card p-4">
            <div className="text-xs font-medium text-muted">You get back</div>
            <AnimatedNumber value={totals.getBack} className="mt-1 block text-xl font-semibold text-pos sm:text-2xl" />
          </div>
          <div className="card p-4">
            <div className="text-xs font-medium text-muted">You owe</div>
            <AnimatedNumber value={totals.owe} className="mt-1 block text-xl font-semibold text-neg sm:text-2xl" />
          </div>
        </motion.div>
      )}

      {error ? (
        <EmptyState
          icon={<FiAlertTriangle />}
          title="Your groups did not load"
          action={
            <Button variant="secondary" onClick={() => load()}>
              Try again
            </Button>
          }
        >
          {error}
        </EmptyState>
      ) : groups === null ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-[156px] rounded-2xl" />
          ))}
        </div>
      ) : groups.length === 0 ? (
        <EmptyState
          icon={<FiUsers />}
          title="No groups yet"
          action={
            <ButtonLink href="/groups/create" icon={<FiPlus />}>
              Create your first group
            </ButtonLink>
          }
        >
          Make a group for a trip, a flat or anything you split, then add friends by the email they signed up with.
        </EmptyState>
      ) : (
        <motion.ul
          variants={listVariants}
          initial="hidden"
          animate="show"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
        >
          {groups.map((g) => (
            <motion.li key={g.id} variants={itemVariants}>
              <GroupCard group={g} />
            </motion.li>
          ))}
        </motion.ul>
      )}
    </div>
  );
}

function GroupCard({ group }: { group: GroupSummary }) {
  const people = group.members.map((m) => ({ id: m.userId, name: m.user?.name }));
  const count = group.members.length;
  return (
    <Link
      href={`/group/${group.id}`}
      className="card card-hover group flex h-full flex-col gap-4 p-5 focus-visible:outline-offset-4"
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className="avatar flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-base font-semibold"
          style={{ "--h": hueOf(group.id) } as React.CSSProperties}
        >
          {group.name.trim().charAt(0).toUpperCase() || "G"}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-semibold text-fg">{group.name}</h2>
          <p className="mt-0.5 text-xs text-muted">
            {count} {count === 1 ? "member" : "members"}
            {group.lastActivityAt ? ` · active ${timeAgo(group.lastActivityAt)}` : " · no entries yet"}
          </p>
        </div>
        <FiChevronRight className="mt-1 shrink-0 text-subtle transition-transform duration-300 group-hover:translate-x-0.5 group-hover:text-fg" />
      </div>
      <div className="mt-auto flex items-center justify-between gap-3">
        <BalanceBadge balance={group.myBalance} size="sm" />
        <AvatarStack people={people} max={4} size="xs" />
      </div>
    </Link>
  );
}
