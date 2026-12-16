"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { FiLink, FiLogOut, FiTrash2, FiX } from "react-icons/fi";

import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Avatar from "@/components/ui/Avatar";
import { Notice } from "@/components/ui/Misc";
import { BalanceBadge } from "@/components/ui/Money";
import PersonSearch from "@/components/groups/PersonSearch";
import { useConfirm } from "@/components/providers/ConfirmProvider";
import { useToast } from "@/components/ToastProvider";
import { api, errorMessage } from "@/utils/api";
import { toneOf } from "@/utils/money";
import { SITE } from "@/utils/site";
import type { Balance, GroupDetail, PublicUser } from "@/utils/types";

type Props = {
  open: boolean;
  onClose: () => void;
  group: GroupDetail;
  balances: Balance[];
  meId: string;
  /** Something changed: reload the group. */
  onChanged: () => void;
  /** Open the invite link window instead. */
  onInvite?: () => void;
};

export default function ManageGroupModal({ open, onClose, group, balances, meId, onChanged, onInvite }: Props) {
  return (
    <Modal open={open} onClose={onClose} title="Manage group" description={group.name} size="md">
      <ManageBody group={group} balances={balances} meId={meId} onChanged={onChanged} onClose={onClose} onInvite={onInvite} />
    </Modal>
  );
}

function ManageBody({ group, balances, meId, onChanged, onClose, onInvite }: Omit<Props, "open">) {
  const router = useRouter();
  const confirm = useConfirm();
  const toast = useToast();

  const [name, setName] = useState(group.name);
  const [nameError, setNameError] = useState<string | null>(null);
  const [savingName, setSavingName] = useState(false);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState<string | null>(null);
  const [memberError, setMemberError] = useState<string | null>(null);
  const [leaveError, setLeaveError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"leave" | "delete" | null>(null);

  const balanceOf = (id: string) => balances.find((b) => b.userId === id)?.balance ?? 0;
  const myBalance = balanceOf(meId);
  const everyoneSettled = balances.every((b) => toneOf(b.balance) === "zero");

  const rename = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return setNameError("The group needs a name.");
    setSavingName(true);
    try {
      await api.patch(`/groups/${group.id}`, { name: trimmed });
      toast.success("Group renamed.");
      onChanged();
    } catch (err) {
      setNameError(errorMessage(err));
    } finally {
      setSavingName(false);
    }
  };

  const addMember = async (person: PublicUser) => {
    setMemberError(null);
    setAdding(true);
    try {
      await api.post(`/groups/${group.id}/members`, { userId: person.id });
      toast.success(`${person.name} is now in the group.`);
      onChanged();
      return true;
    } catch (err) {
      setMemberError(errorMessage(err));
      return false;
    } finally {
      setAdding(false);
    }
  };

  const removeMember = async (userId: string, memberName: string) => {
    setMemberError(null);
    const ok = await confirm({
      title: `Remove ${memberName}?`,
      message: "Their past expenses stay in the group history. You can add them back later.",
      confirmLabel: "Remove",
      tone: "danger",
    });
    if (!ok) return;
    setRemoving(userId);
    try {
      await api.del(`/groups/${group.id}/members/${userId}`);
      toast.success(`${memberName} was removed.`);
      onChanged();
    } catch (err) {
      setMemberError(errorMessage(err));
    } finally {
      setRemoving(null);
    }
  };

  const leave = async () => {
    setLeaveError(null);
    const ok = await confirm({
      title: `Leave ${group.name}?`,
      message: "You will stop seeing this group. Your past expenses stay so the others still have the full history.",
      confirmLabel: "Leave group",
      tone: "danger",
    });
    if (!ok) return;
    setBusy("leave");
    try {
      const res = await api.post<{ ok: boolean; groupDeleted: boolean }>(`/groups/${group.id}/leave`);
      toast.success(res.groupDeleted ? "You were the last member, so the group was deleted." : `You left ${group.name}.`);
      onClose();
      router.push("/groups");
    } catch (err) {
      setLeaveError(errorMessage(err));
      setBusy(null);
    }
  };

  const remove = async () => {
    setDeleteError(null);
    const ok = await confirm({
      title: `Delete ${group.name}?`,
      message: "This deletes the group and every expense and payment in it, for everyone. It cannot be undone.",
      confirmLabel: "Delete group",
      tone: "danger",
    });
    if (!ok) return;
    setBusy("delete");
    try {
      await api.del(`/groups/${group.id}`);
      toast.success(`${group.name} was deleted.`);
      onClose();
      router.push("/groups");
    } catch (err) {
      setDeleteError(errorMessage(err));
      setBusy(null);
    }
  };

  return (
    <div className="space-y-8">
      <form onSubmit={rename} className="flex items-start gap-2" noValidate>
        <Input
          label="Name"
          value={name}
          maxLength={100}
          onChange={(e) => {
            setName(e.target.value);
            setNameError(null);
          }}
          error={nameError ?? undefined}
          wrapperClassName="flex-1"
        />
        <Button
          type="submit"
          variant="secondary"
          className="mt-7 h-11"
          loading={savingName}
          disabled={name.trim() === group.name || !name.trim()}
        >
          Save
        </Button>
      </form>

      <section>
        <div className="mb-3 flex items-baseline justify-between">
          <h3 className="text-sm font-semibold text-fg">People</h3>
          <span className="text-xs text-subtle">
            {group.members.length} of {SITE.maxGroupMembers}
          </span>
        </div>
        <ul className="mb-4 divide-y divide-line rounded-xl border border-line">
          <AnimatePresence initial={false}>
            {group.members.map((m) => {
              const isMe = m.userId === meId;
              const memberName = m.user?.name ?? "Member";
              return (
                <motion.li
                  key={m.userId}
                  layout
                  exit={{ opacity: 0, height: 0 }}
                  className="flex items-center gap-3 px-3 py-2.5"
                >
                  <Avatar name={memberName} seed={m.userId} size="sm" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium text-fg">{isMe ? `${memberName} (you)` : memberName}</div>
                    <div className="truncate text-xs text-muted">{m.user?.email}</div>
                  </div>
                  <BalanceBadge balance={balanceOf(m.userId)} short isYou={isMe} size="sm" className="hidden sm:inline-flex" />
                  {!isMe && (
                    <Button
                      size="icon-sm"
                      variant="ghost"
                      aria-label={`Remove ${memberName}`}
                      title={toneOf(balanceOf(m.userId)) === "zero" ? `Remove ${memberName}` : "They need to be settled up first"}
                      loading={removing === m.userId}
                      onClick={() => removeMember(m.userId, memberName)}
                    >
                      {removing !== m.userId && <FiX />}
                    </Button>
                  )}
                </motion.li>
              );
            })}
          </AnimatePresence>
        </ul>
        {memberError && <Notice tone="error" className="mb-3">{memberError}</Notice>}
        <p className="mb-2 text-sm text-muted">Add someone who already has an account by their email.</p>
        <PersonSearch
          excludeIds={group.members.map((m) => m.userId)}
          onAdd={addMember}
          addLabel="Add to group"
          busy={adding}
        />
        {onInvite && (
          <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-surface-2 px-3.5 py-3">
            <p className="text-sm text-muted">Friend not on Depense yet?</p>
            <Button variant="soft" size="sm" icon={<FiLink />} onClick={onInvite}>
              Share an invite link
            </Button>
          </div>
        )}
      </section>

      <section className="space-y-3 rounded-2xl border border-line p-4">
        <div>
          <h3 className="text-sm font-semibold text-fg">Leave this group</h3>
          <p className="mt-1 text-sm leading-6 text-muted">
            You can leave once your balance here is zero.{" "}
            {toneOf(myBalance) !== "zero" && <BalanceBadge balance={myBalance} size="sm" className="align-middle" />}
          </p>
        </div>
        {leaveError && <Notice tone="error">{leaveError}</Notice>}
        <Button variant="secondary" icon={<FiLogOut />} onClick={leave} loading={busy === "leave"}>
          Leave group
        </Button>
      </section>

      <section className="space-y-3 rounded-2xl border border-neg/30 bg-neg-soft/40 p-4">
        <div>
          <h3 className="text-sm font-semibold text-neg">Delete this group</h3>
          <p className="mt-1 text-sm leading-6 text-muted">
            Removes the group and its whole history for everyone. Only possible when everyone is settled up
            {everyoneSettled ? ", which they are right now." : "."}
          </p>
        </div>
        {deleteError && <Notice tone="error">{deleteError}</Notice>}
        <Button variant="danger" icon={<FiTrash2 />} onClick={remove} loading={busy === "delete"}>
          Delete group
        </Button>
      </section>
    </div>
  );
}
