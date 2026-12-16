"use client";

import { Suspense, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { FiLock, FiMail } from "react-icons/fi";

import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ToastProvider";
import AuthShell, { PasswordToggle } from "@/components/auth/AuthShell";
import Input from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import { Notice } from "@/components/ui/Misc";
import { safeNext } from "@/components/ProtectedRoute";
import { isJoinPath } from "@/utils/invites";
import { api, errorMessage } from "@/utils/api";
import type { User } from "@/utils/types";

type LoginFormInputs = { email: string; password: string };

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const toast = useToast();
  const { login, isLoggedIn, isReady } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const next = safeNext(params.get("next"));

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormInputs>();

  // Already signed in: skip this page
  useEffect(() => {
    if (isReady && isLoggedIn) router.replace(next);
  }, [isReady, isLoggedIn, next, router]);

  const onSubmit = async (data: LoginFormInputs) => {
    setServerError(null);
    try {
      const result = await api.post<{ user: User }>("/auth/login", data);
      await login(result.user);
      const first = result.user?.name?.split(" ")[0];
      toast.success(first ? `Welcome back, ${first}.` : "Welcome back.");
      router.replace(next);
    } catch (err) {
      setServerError(errorMessage(err, "Could not log you in. Please try again."));
    }
  };

  return (
    <AuthShell
      title="Welcome back"
      subtitle={
        isJoinPath(next)
          ? "Log in, then you can join the group you were invited to."
          : "Log in to see your groups and balances."
      }
      footer={
        <>
          New to Depense?{" "}
          <Link href={`/auth/signup${next !== "/groups" ? `?next=${encodeURIComponent(next)}` : ""}`} className="link">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        {serverError && <Notice tone="error">{serverError}</Notice>}
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="you@example.com"
          icon={<FiMail />}
          error={errors.email?.message}
          {...register("email", {
            required: "Please enter your email",
            pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: "Please enter a valid email address" },
          })}
        />
        <Input
          label="Password"
          type={showPassword ? "text" : "password"}
          autoComplete="current-password"
          placeholder="Your password"
          icon={<FiLock />}
          trailing={<PasswordToggle shown={showPassword} onToggle={() => setShowPassword((s) => !s)} />}
          error={errors.password?.message}
          {...register("password", { required: "Please enter your password" })}
        />
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
          {isSubmitting ? "Logging in" : "Log in"}
        </Button>
      </form>
    </AuthShell>
  );
}
