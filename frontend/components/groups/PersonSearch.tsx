"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { FiSearch, FiUserPlus } from "react-icons/fi";

import Input from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import Avatar from "@/components/ui/Avatar";
import { api, errorMessage } from "@/utils/api";
import type { PublicUser } from "@/utils/types";
import { EASE_OUT } from "@/utils/motion";

/**
 * Finds a person by the email they signed up with. Only existing Depense
 * accounts can be found, so the copy says so up front.
 */
export default function PersonSearch({
  excludeIds,
  onAdd,
  addLabel = "Add",
  busy,
}: {
  excludeIds: string[];
  /** Return false to keep the result on screen (for example when adding failed). */
  onAdd: (user: PublicUser) => void | boolean | Promise<void | boolean>;
  addLabel?: string;
  busy?: boolean;
}) {
  const [email, setEmail] = useState("");
  const [found, setFound] = useState<PublicUser | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);

  const search = async () => {
    const value = email.trim();
    setFound(null);
    setError(null);
    if (!value) {
      setError("Type an email address first.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setError("That does not look like an email address.");
      return;
    }
    setSearching(true);
    try {
      const user = await api.get<PublicUser>(`/users?email=${encodeURIComponent(value)}`);
      if (excludeIds.includes(user.id)) setError(`${user.name} is already in this group.`);
      else setFound(user);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSearching(false);
    }
  };

  const add = async () => {
    if (!found) return;
    const ok = await onAdd(found);
    if (ok === false) return;
    setFound(null);
    setEmail("");
  };

  return (
    <div className="space-y-3">
      <div className="flex items-start gap-2">
        <Input
          aria-label="Email address"
          type="email"
          inputMode="email"
          autoComplete="off"
          placeholder="friend@example.com"
          icon={<FiSearch />}
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (error) setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              search();
            }
          }}
          error={error ?? undefined}
          wrapperClassName="flex-1"
        />
        <Button variant="secondary" className="h-11" onClick={search} loading={searching}>
          {searching ? "Finding" : "Find"}
        </Button>
      </div>

      <AnimatePresence initial={false}>
        {found && (
          <motion.div
            key={found.id}
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.98 }}
            transition={{ duration: 0.25, ease: EASE_OUT }}
            className="flex items-center gap-3 rounded-xl border border-line bg-surface-2 p-3"
          >
            <Avatar name={found.name} seed={found.id} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium text-fg">{found.name}</div>
              <div className="truncate text-xs text-muted">{found.email}</div>
            </div>
            <Button size="sm" icon={<FiUserPlus />} onClick={add} loading={busy}>
              {addLabel}
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
