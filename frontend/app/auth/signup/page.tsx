"use client";

import { Suspense, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { FiLock, FiMail, FiUser } from "react-icons/fi";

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

type SignupFormInputs = { name: string; email: string; password: string };

export default function SignupPage() {
  return (
    <Suspense>
      <SignupForm />
    </Suspense>
  );
}

function SignupForm() {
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
  } = useForm<SignupFormInputs>();

  useEffect(() => {
    if (isReady && isLoggedIn) router.replace(next);
  }, [isReady, isLoggedIn, next, router]);

  const onSubmit = async (data: SignupFormInputs) => {
    setServerError(null);
    try {
      const result = await api.post<{ user: User }>("/auth/signup", {
        ...data,
        name: data.name.trim(),
      });
      await login(result.user);
      toast.success(
        isJoinPath(next) ? "Your account is ready." : "Your account is ready. Start by creating a group."
      );
      router.replace(next);
    } catch (err) {
      setServerError(errorMessage(err, "Could not create your account. Please try again."));
    }
  };

  return (
    <AuthShell
      title="Create your account"
      subtitle={
        isJoinPath(next)
          ? "Create your account, then you can join the group you were invited to."
          : "Free while Depense is in beta. No card needed."
      }
      footer={
        <>
          Already have an account?{" "}
          <Link href={`/auth/login${next !== "/groups" ? `?next=${encodeURIComponent(next)}` : ""}`} className="link">
            Log in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        {serverError && <Notice tone="error">{serverError}</Notice>}
        <Input
          label="Name"
          autoComplete="name"
          placeholder="What your friends call you"
          icon={<FiUser />}
          error={errors.name?.message}
          {...register("name", {
            required: "Please enter your name",
            validate: (v) => v.trim().length > 0 || "Please enter your name",
            maxLength: { value: 100, message: "Please keep your name under 100 characters" },
          })}
        />
        <Input
          label="Email"
          type="email"
          autoComplete="email"
          inputMode="email"
          placeholder="you@example.com"
          icon={<FiMail />}
          hint="Friends will use this email to add you to their groups."
          error={errors.email?.message}
          {...register("email", {
            required: "Please enter your email",
            pattern: { value: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, message: "Please enter a valid email address" },
          })}
        />
        <Input
          label="Password"
          type={showPassword ? "text" : "password"}
          autoComplete="new-password"
          placeholder="At least 8 characters"
          icon={<FiLock />}
          trailing={<PasswordToggle shown={showPassword} onToggle={() => setShowPassword((s) => !s)} />}
          error={errors.password?.message}
          {...register("password", {
            required: "Please choose a password",
            minLength: { value: 8, message: "Use at least 8 characters" },
            maxLength: { value: 128, message: "Please keep it under 128 characters" },
          })}
        />
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
          {isSubmitting ? "Creating your account" : "Create account"}
        </Button>
        <p className="text-center text-xs leading-5 text-subtle">
          By signing up you agree to the{" "}
          <Link href="/terms" className="underline underline-offset-2 hover:text-fg">
            terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="underline underline-offset-2 hover:text-fg">
            privacy policy
          </Link>
          .
        </p>
      </form>
    </AuthShell>
  );
}
