"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle } from "lucide-react";
import Link from "next/link";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { PasswordInput } from "@/components/auth/password-input";
import { rememberBrowserSession } from "@/lib/auth/browser-session";
import { Button } from "@/components/ui/button";
import { mapAuthError, SUPABASE_CONFIGURATION_MESSAGE } from "@/lib/auth/form-feedback";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

const schema = z.object({
  email: z.string().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password."),
});
type FormValues = z.infer<typeof schema>;

export function LoginForm() {
  const router = useRouter();
  const isConfigured = isSupabaseConfigured();
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const submissionLock = useRef(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema), shouldFocusError: true });

  async function onSubmit(values: FormValues) {
    if (submissionLock.current) return;
    if (!isConfigured) {
      setSubmissionError(SUPABASE_CONFIGURATION_MESSAGE);
      return;
    }

    submissionLock.current = true;
    setSubmissionError(null);
    try {
      const { data, error } = await createClient().auth.signInWithPassword(values);
      if (error) {
        setSubmissionError(mapAuthError(error, "sign-in"));
        return;
      }
      rememberBrowserSession(data.session);
      const next = new URLSearchParams(window.location.search).get("next");
      router.replace(
        (next?.startsWith("/") && !next.startsWith("//") ? next : "/") as Route,
      );
      router.refresh();
    } catch (error) {
      setSubmissionError(mapAuthError(error, "sign-in"));
    } finally {
      submissionLock.current = false;
    }
  }

  return (
    <form className="mt-8 space-y-4" noValidate onSubmit={handleSubmit(onSubmit)}>
      {!isConfigured ? (
        <p
          aria-live="polite"
          className="rounded-xl border border-amber-300/20 bg-amber-300/[0.06] p-3 text-sm leading-6 text-amber-100"
        >
          {SUPABASE_CONFIGURATION_MESSAGE}
        </p>
      ) : null}
      <label className="block space-y-2" htmlFor="login-email">
        <span className="text-sm font-medium">Email</span>
        <input
          {...register("email")}
          aria-describedby={errors.email ? "login-email-error" : undefined}
          aria-invalid={Boolean(errors.email)}
          autoComplete="email"
          className="h-12 w-full rounded-xl border border-border bg-background px-4 text-sm outline-none transition focus:border-white/40 focus:ring-2 focus:ring-white/10"
          id="login-email"
          placeholder="you@example.com"
          type="email"
        />
      </label>
      {errors.email ? (
        <p className="text-sm text-red-300" id="login-email-error" role="alert">
          {errors.email.message}
        </p>
      ) : null}
      <div className="block space-y-2">
        <div className="flex items-center justify-between text-sm font-medium">
          <label htmlFor="login-password">Password</label>
          <Link
            className="text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            href="/forgot-password"
          >
            Forgot password?
          </Link>
        </div>
        <PasswordInput
          {...register("password")}
          aria-describedby={errors.password ? "login-password-error" : undefined}
          aria-invalid={Boolean(errors.password)}
          autoComplete="current-password"
          id="login-password"
        />
      </div>
      {errors.password ? (
        <p className="text-sm text-red-300" id="login-password-error" role="alert">
          {errors.password.message}
        </p>
      ) : null}
      {submissionError ? (
        <p aria-live="polite" className="text-sm text-red-300" role="alert">
          {submissionError}
        </p>
      ) : null}
      <Button
        className="h-12 w-full"
        disabled={!isConfigured || isSubmitting}
        type="submit"
      >
        {isSubmitting ? <LoaderCircle className="mr-2 size-4 animate-spin" /> : null}
        {isSubmitting ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
