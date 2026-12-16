"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { FiClock, FiLink2, FiUsers } from "react-icons/fi";

import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ToastProvider";
import Button, { ButtonLink } from "@/components/ui/Button";
import { Notice, Skeleton } from "@/components/ui/Misc";
import { hueOf } from "@/components/ui/Avatar";
import { ApiError, api, errorMessage, isAbort } from "@/utils/api";
import { inviteExpiryLabel, joinPath } from "@/utils/invites";
import { EASE_OUT } from "@/utils/motion";
import type { InvitePreview, JoinResult } from "@/utils/types";

type State =
  | { kind: "loading" }
  | { kind: "ready"; preview: InvitePreview }
  | { kind: "broken"; message: string };

export default function JoinPage() {
  const params = useParams();
  const token = String(params?.token ?? "");
  const router = useRouter();
  const toast = useToast();
  const { user, isReady, isLoggedIn } = useAuth();

  const [state, setState] = useState<State>({ kind: "loading" });
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  useEffect(() => {
    const ctrl = new AbortController();
    api
      .get<InvitePreview>(`/invites/${encodeURIComponent(token)}`, ctrl.signal)
      .then((preview) => setState({ kind: "ready", preview }))
      .catch((err) => {
        if (isAbort(err)) return;
        setState({ kind: "broken", message: errorMessage(err) });
      });
    return () => ctrl.abort();
  }, [token]);

  const join = async () => {
    setJoinError(null);
    setJoining(true);
    try {
      const res = await api.post<JoinResult>(`/invites/${encodeURIComponent(token)}/join`);
      const name = state.kind === "ready" ? state.preview.group.name : "the group";
      toast.success(res.joined ? `You joined ${name}.` : `You are already in ${name}.`);
      router.replace(`/group/${res.groupId}`);
    } catch (err) {
      if (err instanceof ApiError && (err.status === 404 || err.status === 410)) {
        setState({ kind: "broken", message: err.message });
      } else {
        setJoinError(errorMessage(err));
      }
      setJoining(false);
    }
  };

  const next = encodeURIComponent(joinPath(token));

  return (
    <div className="relative flex min-h-[calc(100dvh-4rem)] items-start justify-center overflow-hidden px-4 pt-10 pb-16 sm:items-center sm:pt-6">
      <div aria-hidden="true" className="bg-grid pointer-events-none absolute inset-0 opacity-60" />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 h-[420px] w-[680px] -translate-x-1/2 rounded-full bg-brand opacity-[0.12] blur-[110px]"
      />
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.6, ease: EASE_OUT }}
        className="relative w-full max-w-[420px]"
      >
        <div className="card p-6 shadow-md sm:p-8">
          {state.kind === "loading" && (
            <div aria-busy="true" aria-label="Loading the invite" className="space-y-4">
              <Skeleton className="h-16 w-16 rounded-2xl" />
              <Skeleton className="h-7 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-11 rounded-xl" />
            </div>
          )}

          {state.kind === "broken" && (
            <div className="text-center">
              <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-surface-2 text-xl text-muted">
                <FiLink2 aria-hidden="true" />
              </span>
              <h1 className="mt-5 text-xl font-semibold tracking-tight text-fg">This link does not work</h1>
              <p className="mt-2 text-sm leading-6 text-muted">{state.message}</p>
              <ButtonLink href={isLoggedIn ? "/groups" : "/"} variant="secondary" className="mt-6">
                {isLoggedIn ? "Go to your groups" : "Go to the home page"}
              </ButtonLink>
            </div>
          )}

          {state.kind === "ready" && (
            <Invite
              preview={state.preview}
              isReady={isReady}
              isLoggedIn={isLoggedIn}
              userName={user?.name}
              joining={joining}
              joinError={joinError}
              onJoin={join}
              next={next}
              seed={token}
            />
          )}
        </div>
        {state.kind === "ready" && (
          <p className="mt-6 text-center text-xs leading-5 text-subtle">
            Depense only keeps track of who paid what. It never moves money.
          </p>
        )}
      </motion.div>
    </div>
  );
}

function Invite({
  preview,
  isReady,
  isLoggedIn,
  userName,
  joining,
  joinError,
  onJoin,
  next,
  seed,
}: {
  preview: InvitePreview;
  isReady: boolean;
  isLoggedIn: boolean;
  userName?: string;
  joining: boolean;
  joinError: string | null;
  onJoin: () => void;
  next: string;
  seed: string;
}) {
  const { name, memberCount } = preview.group;
  return (
    <div>
      <span
        aria-hidden="true"
        className="avatar flex h-16 w-16 items-center justify-center rounded-2xl text-3xl font-semibold"
        style={{ "--h": hueOf(seed) } as React.CSSProperties}
      >
        {name.trim().charAt(0).toUpperCase() || "G"}
      </span>
      <p className="eyebrow mt-5">You are invited to join</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight break-words text-fg">{name}</h1>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
        <li className="flex items-center gap-1.5">
          <FiUsers aria-hidden="true" /> {memberCount} {memberCount === 1 ? "member" : "members"}
        </li>
        <li className="flex items-center gap-1.5">
          <FiClock aria-hidden="true" /> {inviteExpiryLabel(preview.expiresAt)}
        </li>
      </ul>

      <div className="mt-7 space-y-3">
        {joinError && <Notice tone="error">{joinError}</Notice>}

        {preview.full ? (
          <Notice tone="warn">This group is full, so nobody new can join right now.</Notice>
        ) : !isReady ? (
          <Skeleton className="h-11 rounded-xl" />
        ) : isLoggedIn ? (
          <>
            <Button size="lg" className="w-full" loading={joining} onClick={onJoin} data-autofocus>
              Join {name}
            </Button>
            {userName && <p className="text-center text-xs text-subtle">Joining as {userName}</p>}
          </>
        ) : (
          <>
            <ButtonLink href={`/auth/signup?next=${next}`} size="lg" className="w-full">
              Sign up to join
            </ButtonLink>
            <ButtonLink href={`/auth/login?next=${next}`} variant="secondary" size="lg" className="w-full">
              I already have an account
            </ButtonLink>
          </>
        )}
      </div>
    </div>
  );
}
