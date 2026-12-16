"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { QRCodeSVG } from "qrcode.react";
import { FiCheck, FiCopy, FiLink, FiRefreshCw, FiShare2, FiSlash } from "react-icons/fi";
import { FaWhatsapp } from "react-icons/fa6";

import Modal from "@/components/ui/Modal";
import Button from "@/components/ui/Button";
import { buttonClasses } from "@/components/ui/buttonStyles";
import { Collapse, Notice, Skeleton } from "@/components/ui/Misc";
import { useConfirm } from "@/components/providers/ConfirmProvider";
import { useToast } from "@/components/ToastProvider";
import { api, errorMessage, isAbort } from "@/utils/api";
import { inviteExpiryLabel, inviteMessage, inviteUrl, whatsappHref } from "@/utils/invites";
import { EASE_OUT } from "@/utils/motion";
import type { GroupInvite } from "@/utils/types";

type Props = {
  open: boolean;
  onClose: () => void;
  groupId: string;
  groupName: string;
};

export default function InviteModal({ open, onClose, groupId, groupName }: Props) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Invite people"
      description="Share a link. Friends sign up or log in, then join with one tap."
      size="sm"
    >
      <InviteBody groupId={groupId} groupName={groupName} />
    </Modal>
  );
}

function InviteBody({ groupId, groupName }: { groupId: string; groupName: string }) {
  const confirm = useConfirm();
  const toast = useToast();

  const [invite, setInvite] = useState<GroupInvite | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busy, setBusy] = useState<"create" | "renew" | "off" | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);
  const [canShare, setCanShare] = useState(false);
  const [origin, setOrigin] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setOrigin(window.location.origin);
    setCanShare(typeof navigator !== "undefined" && typeof navigator.share === "function");
  }, []);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      setLoadError(null);
      try {
        const res = await api.get<{ invite: GroupInvite | null }>(`/groups/${groupId}/invite`, signal);
        setInvite(res.invite);
      } catch (err) {
        if (!isAbort(err)) setLoadError(errorMessage(err));
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [groupId]
  );

  useEffect(() => {
    const ctrl = new AbortController();
    load(ctrl.signal);
    return () => ctrl.abort();
  }, [load]);

  const url = invite && origin ? inviteUrl(invite.token, origin) : "";

  const makeLink = async (kind: "create" | "renew") => {
    if (kind === "renew") {
      const ok = await confirm({
        title: "Make a new link?",
        message: "The current link stops working. People who already joined stay in the group.",
        confirmLabel: "Make new link",
      });
      if (!ok) return;
    }
    setActionError(null);
    setBusy(kind);
    try {
      const res = await api.post<{ invite: GroupInvite }>(`/groups/${groupId}/invite`);
      setInvite(res.invite);
      setCopied(false);
      if (kind === "renew") toast.success("New link ready. The old one no longer works.");
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const turnOff = async () => {
    const ok = await confirm({
      title: "Turn off this link?",
      message: "Nobody new can join with it. People who already joined stay in the group.",
      confirmLabel: "Turn off",
      tone: "danger",
    });
    if (!ok) return;
    setActionError(null);
    setBusy("off");
    try {
      await api.del(`/groups/${groupId}/invite`);
      setInvite(null);
      setShowQr(false);
      toast.success("Invite link turned off.");
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const copy = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Older browsers: select the text so the person can copy it themselves.
      inputRef.current?.select();
      toast.info("Select the link and copy it.");
      return;
    }
    setCopied(true);
    toast.success("Link copied.");
    window.setTimeout(() => setCopied(false), 2000);
  };

  const share = async () => {
    if (!url) return;
    try {
      await navigator.share({ title: `Join ${groupName}`, text: inviteMessage(groupName, url) });
    } catch {
      // Closing the share sheet is not an error worth showing.
    }
  };

  if (loading) {
    return (
      <div className="space-y-3" aria-busy="true">
        <Skeleton className="h-11 rounded-xl" />
        <Skeleton className="h-10 rounded-xl" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="space-y-3">
        <Notice tone="error">{loadError}</Notice>
        <Button variant="secondary" onClick={() => { setLoading(true); load(); }}>
          Try again
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {actionError && <Notice tone="error">{actionError}</Notice>}

      <AnimatePresence mode="wait" initial={false}>
        {!invite ? (
          <motion.div
            key="empty"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25, ease: EASE_OUT }}
            className="space-y-4"
          >
            <div className="flex items-start gap-3 rounded-2xl bg-surface-2 p-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
                <FiLink aria-hidden="true" />
              </span>
              <p className="text-sm leading-6 text-muted">
                Anyone with the link can join this group once they sign up or log in. It stops working after
                7 days, and you can turn it off at any time.
              </p>
            </div>
            <Button className="w-full" icon={<FiLink />} loading={busy === "create"} onClick={() => makeLink("create")}>
              Create invite link
            </Button>
          </motion.div>
        ) : (
          <motion.div
            key="link"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.25, ease: EASE_OUT }}
            className="space-y-4"
          >
            <div>
              <label htmlFor="invite-link" className="mb-1.5 block text-sm font-medium text-fg">
                Invite link
              </label>
              <div className="flex gap-2">
                <input
                  id="invite-link"
                  ref={inputRef}
                  readOnly
                  value={url}
                  onFocus={(e) => e.currentTarget.select()}
                  className="field min-w-0 flex-1 font-mono text-[13px]"
                />
                <Button
                  variant={copied ? "soft" : "secondary"}
                  icon={copied ? <FiCheck /> : <FiCopy />}
                  onClick={copy}
                  data-autofocus
                >
                  {copied ? "Copied" : "Copy"}
                </Button>
              </div>
              <p className="mt-1.5 text-xs text-subtle">{inviteExpiryLabel(invite.expiresAt)}</p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <a
                href={whatsappHref(groupName, url)}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClasses("secondary", "md", "w-full")}
              >
                <FaWhatsapp aria-hidden="true" className="text-[#25D366]" /> WhatsApp
              </a>
              {canShare ? (
                <Button variant="secondary" icon={<FiShare2 />} onClick={share} className="w-full">
                  Share
                </Button>
              ) : (
                <Button variant="secondary" onClick={() => setShowQr((v) => !v)} className="w-full" aria-expanded={showQr}>
                  {showQr ? "Hide QR code" : "Show QR code"}
                </Button>
              )}
            </div>
            {canShare && (
              <button
                type="button"
                onClick={() => setShowQr((v) => !v)}
                aria-expanded={showQr}
                className="link text-sm"
              >
                {showQr ? "Hide QR code" : "Show QR code"}
              </button>
            )}

            <Collapse open={showQr}>
              <div className="flex flex-col items-center gap-2 pt-1">
                <div className="rounded-2xl bg-white p-3 shadow-sm">
                  <QRCodeSVG value={url} size={176} level="M" aria-label={`QR code for the invite link to ${groupName}`} />
                </div>
                <p className="text-xs text-subtle">Friends can scan this with their phone camera.</p>
              </div>
            </Collapse>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
              <Button
                variant="ghost"
                size="sm"
                icon={<FiRefreshCw />}
                loading={busy === "renew"}
                onClick={() => makeLink("renew")}
              >
                Make a new link
              </Button>
              <Button variant="danger-ghost" size="sm" icon={<FiSlash />} loading={busy === "off"} onClick={turnOff}>
                Turn off link
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
