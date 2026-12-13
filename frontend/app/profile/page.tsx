"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { FiLock, FiLogOut, FiMoon, FiSun, FiTrash2 } from "react-icons/fi";

import ProtectedRoute from "@/components/ProtectedRoute";
import ProfileStats from "@/components/ProfileStats";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/context/ThemeContext";
import { useToast } from "@/components/ToastProvider";
import { PasswordToggle } from "@/components/auth/AuthShell";
import Avatar from "@/components/ui/Avatar";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import Modal from "@/components/ui/Modal";
import { Collapse, Notice, PageHeader } from "@/components/ui/Misc";
import { Segmented } from "@/components/ui/Tabs";
import { ApiError, api, errorMessage } from "@/utils/api";
import { formatINR } from "@/utils/money";

export default function ProfilePage() {
  return (
    <ProtectedRoute>
      <ProfileView />
    </ProtectedRoute>
  );
}

function ProfileView() {
  const { user, logout } = useAuth();
  const router = useRouter();
  const [deleting, setDeleting] = useState(false);

  return (
    <div className="page">
      <PageHeader title="Profile" description="Your details, your numbers and your settings." />

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <section className="card p-5 sm:p-6">
            <div className="flex items-center gap-4">
              <Avatar name={user?.name} seed={user?.id} size="lg" />
              <div className="min-w-0">
                <h2 className="truncate text-lg font-semibold text-fg">{user?.name}</h2>
                <p className="truncate text-sm text-muted">{user?.email}</p>
              </div>
            </div>
            <div className="mt-6">
              <ProfileStats />
            </div>
          </section>

          <AppearanceCard />
        </div>

        <div className="space-y-6">
          <NameCard />
          <PasswordCard />

          <section className="card p-5 sm:p-6">
            <h2 className="font-semibold text-fg">Session</h2>
            <p className="mt-1 text-sm leading-6 text-muted">Log out of Depense on this device.</p>
            <Button
              variant="secondary"
              className="mt-4"
              icon={<FiLogOut />}
              onClick={async () => {
                await logout();
                router.push("/");
              }}
            >
              Log out
            </Button>
          </section>

          <section className="rounded-2xl border border-neg/30 bg-neg-soft/40 p-5 sm:p-6">
            <h2 className="font-semibold text-neg">Delete account</h2>
            <p className="mt-1 text-sm leading-6 text-muted">
              You need to be settled up in every group first. Your personal expenses are deleted. Group entries stay
              so the other members&#39; balances remain correct, but your name is replaced with &quot;Deleted
              user&quot;.
            </p>
            <Button variant="danger" className="mt-4" icon={<FiTrash2 />} onClick={() => setDeleting(true)}>
              Delete my account
            </Button>
          </section>
        </div>
      </div>

      <DeleteAccountModal open={deleting} onClose={() => setDeleting(false)} />
    </div>
  );
}

function AppearanceCard() {
  const { theme, setTheme, isMounted } = useTheme();
  return (
    <section className="card flex flex-wrap items-center justify-between gap-4 p-5 sm:p-6">
      <div>
        <h2 className="font-semibold text-fg">Appearance</h2>
        <p className="mt-1 text-sm text-muted">Saved on this device.</p>
      </div>
      {isMounted && (
        <Segmented
          layoutId="theme-choice"
          label="Theme"
          value={theme}
          onChange={setTheme}
          items={[
            { id: "light", label: "Light", icon: <FiSun size={14} /> },
            { id: "dark", label: "Dark", icon: <FiMoon size={14} /> },
          ]}
        />
      )}
    </section>
  );
}

function NameCard() {
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<{ name: string }>({ defaultValues: { name: user?.name ?? "" } });
  const [serverError, setServerError] = useState<string | null>(null);
  const current = watch("name");

  const onSubmit = handleSubmit(async ({ name }) => {
    setServerError(null);
    try {
      await api.patch("/auth/profile", { name: name.trim() });
      await refreshUser();
      toast.success("Name updated.");
    } catch (err) {
      setServerError(errorMessage(err));
    }
  });

  return (
    <section className="card p-5 sm:p-6">
      <h2 className="font-semibold text-fg">Your name</h2>
      <p className="mt-1 text-sm leading-6 text-muted">This is what people see in your groups.</p>
      <form onSubmit={onSubmit} className="mt-4 space-y-4" noValidate>
        <Input
          aria-label="Name"
          autoComplete="name"
          error={errors.name?.message}
          {...register("name", {
            validate: (v) => (v.trim().length > 0 && v.trim().length <= 100) || "Use between 1 and 100 characters",
          })}
        />
        <Input label="Email" value={user?.email ?? ""} readOnly hint="Your email cannot be changed." />
        {serverError && <Notice tone="error">{serverError}</Notice>}
        <Button type="submit" loading={isSubmitting} disabled={current.trim() === (user?.name ?? "")}>
          {isSubmitting ? "Saving" : "Save name"}
        </Button>
      </form>
    </section>
  );
}

type PasswordForm = { currentPassword: string; newPassword: string; confirmPassword: string };

function PasswordCard() {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [show, setShow] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    watch,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PasswordForm>();

  const onSubmit = handleSubmit(async (data) => {
    setServerError(null);
    try {
      await api.patch("/auth/password", {
        currentPassword: data.currentPassword,
        newPassword: data.newPassword,
      });
      toast.success("Password changed. You are still logged in here, and other devices have been logged out.");
      reset();
      setOpen(false);
    } catch (err) {
      setServerError(errorMessage(err));
    }
  });

  return (
    <section className="card p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-semibold text-fg">Password</h2>
          <p className="mt-1 text-sm leading-6 text-muted">Changing it logs you out everywhere else.</p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {open ? "Cancel" : "Change"}
        </Button>
      </div>
      <Collapse open={open}>
        <form onSubmit={onSubmit} className="space-y-4 pt-5" noValidate>
          <Input
            label="Current password"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            icon={<FiLock />}
            error={errors.currentPassword?.message}
            {...register("currentPassword", { required: "Enter your current password" })}
          />
          <Input
            label="New password"
            type={show ? "text" : "password"}
            autoComplete="new-password"
            icon={<FiLock />}
            trailing={<PasswordToggle shown={show} onToggle={() => setShow((s) => !s)} />}
            error={errors.newPassword?.message}
            {...register("newPassword", {
              required: "Choose a new password",
              minLength: { value: 8, message: "Use at least 8 characters" },
              maxLength: { value: 128, message: "Please keep it under 128 characters" },
            })}
          />
          <Input
            label="Confirm new password"
            type={show ? "text" : "password"}
            autoComplete="new-password"
            icon={<FiLock />}
            error={errors.confirmPassword?.message}
            {...register("confirmPassword", {
              validate: (v) => v === watch("newPassword") || "The two passwords do not match",
            })}
          />
          {serverError && <Notice tone="error">{serverError}</Notice>}
          <Button type="submit" loading={isSubmitting}>
            {isSubmitting ? "Saving" : "Change password"}
          </Button>
        </form>
      </Collapse>
    </section>
  );
}

type Unsettled = { groupId: string; name: string; balance: number };

function DeleteAccountModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { logout } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unsettled, setUnsettled] = useState<Unsettled[]>([]);
  const [busy, setBusy] = useState(false);

  const close = () => {
    setPassword("");
    setError(null);
    setUnsettled([]);
    onClose();
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setUnsettled([]);
    if (!password) return setError("Enter your password to confirm.");
    setBusy(true);
    try {
      await api.del("/auth/account", { password });
      await logout();
      toast.success("Your account has been deleted.");
      router.replace("/");
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        const data = err.data as { groups?: Unsettled[] } | null;
        setUnsettled(data?.groups ?? []);
        setError("Please settle up in these groups first:");
      } else {
        setError(errorMessage(err));
      }
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      title="Delete your account?"
      description="This cannot be undone."
      size="sm"
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Input
          label="Your password"
          type={show ? "text" : "password"}
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          trailing={<PasswordToggle shown={show} onToggle={() => setShow((s) => !s)} />}
          data-autofocus
        />
        {error && (
          <Notice tone="error">
            {error}
            {unsettled.length > 0 && (
              <ul className="mt-2 space-y-1">
                {unsettled.map((g) => (
                  <li key={g.groupId}>
                    <Link href={`/group/${g.groupId}`} onClick={close} className="font-medium underline underline-offset-2">
                      {g.name}
                    </Link>{" "}
                    ({g.balance < 0 ? "you owe" : "you get back"} {formatINR(g.balance)})
                  </li>
                ))}
              </ul>
            )}
          </Notice>
        )}
        <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={close} disabled={busy}>
            Keep my account
          </Button>
          <Button type="submit" variant="danger" loading={busy}>
            Delete account
          </Button>
        </div>
      </form>
    </Modal>
  );
}
