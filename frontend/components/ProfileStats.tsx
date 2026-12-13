"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "framer-motion";
import clsx from "clsx";
import { FiArrowDownLeft, FiArrowUpRight, FiCreditCard, FiUsers } from "react-icons/fi";

import Button from "@/components/ui/Button";
import { AnimatedNumber, toneText } from "@/components/ui/Money";
import { Skeleton } from "@/components/ui/Misc";
import { api, errorMessage, isAbort } from "@/utils/api";
import { balanceText, toneOf } from "@/utils/money";
import { itemVariants, listVariants } from "@/utils/motion";
import type { ProfileStat } from "@/utils/types";

export default function ProfileStats() {
  const [stats, setStats] = useState<ProfileStat | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (signal?: AbortSignal) => {
    setError(null);
    try {
      setStats(await api.get<ProfileStat>("/profile/stats", signal));
    } catch (err) {
      if (!isAbort(err)) setError(errorMessage(err, "Could not load your numbers."));
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    load(controller.signal);
    return () => controller.abort();
  }, [load]);

  if (error && !stats) {
    return (
      <div className="flex flex-col items-start gap-3 text-sm text-muted">
        <p>{error}</p>
        <Button variant="secondary" size="sm" onClick={() => load()}>
          Try again
        </Button>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="grid gap-3 sm:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-[88px] rounded-2xl" />
        ))}
      </div>
    );
  }

  const net = stats.net.type === "owed" ? stats.net.amount : stats.net.type === "owes" ? -stats.net.amount : 0;
  const tone = toneOf(net);

  return (
    <div className="space-y-3">
      <motion.div variants={listVariants} initial="hidden" animate="show" className="grid gap-3 sm:grid-cols-2">
        <Tile icon={<FiUsers />} label="Groups you are in">
          <span className="tnum">{stats.groupsCount}</span>
        </Tile>
        <Tile icon={<FiCreditCard />} label="You paid in total">
          <AnimatedNumber value={stats.totalPaid} />
        </Tile>
        <Tile icon={<FiArrowDownLeft />} label="You get back" tone="pos">
          <AnimatedNumber value={stats.totalReceivable} />
        </Tile>
        <Tile icon={<FiArrowUpRight />} label="You owe" tone="neg">
          <AnimatedNumber value={stats.totalOwes} />
        </Tile>
      </motion.div>
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.25 }}
        className={clsx(
          "rounded-2xl px-4 py-3.5 text-sm font-medium",
          tone === "pos" ? "bg-pos-soft" : tone === "neg" ? "bg-neg-soft" : "bg-surface-2",
          toneText[tone]
        )}
      >
        Across all groups: {balanceText(net, "you").replace(/^You/, "you")}.
      </motion.div>
    </div>
  );
}

function Tile({
  icon,
  label,
  tone,
  children,
}: {
  icon: React.ReactNode;
  label: string;
  tone?: "pos" | "neg";
  children: React.ReactNode;
}) {
  return (
    <motion.div variants={itemVariants} className="rounded-2xl border border-line bg-surface p-4">
      <div className="flex items-center gap-2 text-xs font-medium text-muted">
        <span
          className={clsx(
            "flex h-6 w-6 items-center justify-center rounded-lg",
            tone === "pos" ? "bg-pos-soft text-pos" : tone === "neg" ? "bg-neg-soft text-neg" : "bg-brand-soft text-brand"
          )}
        >
          {icon}
        </span>
        {label}
      </div>
      <div className={clsx("mt-2 text-xl font-semibold", tone ? toneText[tone] : "text-fg")}>{children}</div>
    </motion.div>
  );
}
