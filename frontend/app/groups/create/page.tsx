"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { FiArrowLeft, FiX } from "react-icons/fi";

import ProtectedRoute from "@/components/ProtectedRoute";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ToastProvider";
import PersonSearch from "@/components/groups/PersonSearch";
import Input from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import Avatar from "@/components/ui/Avatar";
import { Notice } from "@/components/ui/Misc";
import { api, errorMessage } from "@/utils/api";
import { SITE } from "@/utils/site";
import type { PublicUser } from "@/utils/types";

export default function CreateGroupPage() {
  return (
    <ProtectedRoute>
      <CreateGroupForm />
    </ProtectedRoute>
  );
}

function CreateGroupForm() {
  const { user } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const [name, setName] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [members, setMembers] = useState<PublicUser[]>([]);
  const [serverError, setServerError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const excludeIds = [user?.id ?? "", ...members.map((m) => m.id)];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setServerError(null);
    const trimmed = name.trim();
    if (!trimmed) {
      setNameError("Please give the group a name.");
      return;
    }
    setSaving(true);
    try {
      const group = await api.post<{ id: string }>("/groups", {
        name: trimmed,
        members: members.map((m) => m.id),
      });
      toast.success(`${trimmed} is ready. Add your first expense.`);
      router.push(`/group/${group.id}`);
    } catch (err) {
      setServerError(errorMessage(err, "Could not create the group. Please try again."));
      setSaving(false);
    }
  };

  return (
    <div className="page max-w-2xl">
      <Link
        href="/groups"
        className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-muted transition-colors hover:text-fg"
      >
        <FiArrowLeft /> All groups
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight text-fg sm:text-3xl">New group</h1>
      <p className="mt-1.5 text-[15px] leading-6 text-muted">
        Name it, add the people you split costs with, and you are set. You can add more people later.
      </p>

      <form onSubmit={submit} className="card mt-8 divide-y divide-line" noValidate>
        <section className="p-5 sm:p-6">
          <Input
            label="Group name"
            placeholder="Goa trip, Flat 302, Friday lunch"
            maxLength={100}
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (nameError) setNameError(null);
            }}
            error={nameError ?? undefined}
            autoFocus
          />
        </section>

        <section className="space-y-4 p-5 sm:p-6">
          <div>
            <h2 className="text-sm font-medium text-fg">People</h2>
            <p className="mt-1 text-sm leading-6 text-muted">
              Add people who already have an account by their email. For everyone else, create the group and
              then share an invite link from it.
            </p>
          </div>

          <PersonSearch
            excludeIds={excludeIds}
            onAdd={(p) => setMembers((list) => [...list, p])}
            addLabel="Add"
          />

          <ul className="space-y-1">
            <li className="flex items-center gap-3 rounded-xl px-2 py-2">
              <Avatar name={user?.name} seed={user?.id} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium text-fg">{user?.name} (you)</div>
                <div className="text-xs text-muted">Added automatically</div>
              </div>
            </li>
            <AnimatePresence initial={false}>
              {members.map((m) => (
                <motion.li
                  key={m.id}
                  layout
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.25 }}
                  className="overflow-hidden"
                >
                  <div className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-surface-2">
                    <Avatar name={m.name} seed={m.id} size="sm" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-fg">{m.name}</div>
                      <div className="truncate text-xs text-muted">{m.email}</div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMembers((list) => list.filter((x) => x.id !== m.id))}
                      aria-label={`Remove ${m.name}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-subtle transition-colors hover:bg-neg-soft hover:text-neg"
                    >
                      <FiX />
                    </button>
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          <p className="text-xs text-subtle">
            {members.length + 1} of {SITE.maxGroupMembers} people
          </p>
        </section>

        <section className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex-1">{serverError && <Notice tone="error">{serverError}</Notice>}</div>
          <Button type="submit" size="lg" loading={saving} className="w-full sm:w-auto">
            {saving ? "Creating" : "Create group"}
          </Button>
        </section>
      </form>
    </div>
  );
}
