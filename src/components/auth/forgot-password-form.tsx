"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CheckCircle2, LoaderCircle } from "lucide-react";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { mapAuthError, SUPABASE_CONFIGURATION_MESSAGE } from "@/lib/auth/form-feedback";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

const schema = z.object({ email: z.string().email("Enter a valid email address.") });
type FormValues = z.infer<typeof schema>;

export function ForgotPasswordForm() {
  const isConfigured = isSupabaseConfigured();
  const [state, setState] = useState<"idle" | "sent">("idle");
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const submissionLock = useRef(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema), shouldFocusError: true });

  async function onSubmit({ email }: FormValues) {
    if (submissionLock.current) return;
    if (!isConfigured) {
      setSubmissionError(SUPABASE_CONFIGURATION_MESSAGE);
      return;
    }
    submissionLock.current = true;
    setState("idle");
    setSubmissionError(null);
    try {
      const { error } = await createClient().auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      });
      if (error) {
        setSubmissionError(mapAuthError(error, "reset"));
        return;
      }
      setState("sent");
    } catch (error) {
      setSubmissionError(mapAuthError(error, "reset"));
    } finally {
      submissionLock.current = false;
    }
  }

  if (state === "sent") {
    return (
      <section
        aria-live="polite"
        className="mt-8 rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.06] p-5"
      >
        <CheckCircle2 className="size-5 text-emerald-300" />
        <h2 className="mt-3 text-lg font-semibold tracking-tight">Check your email</h2>
        <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
          If an account exists for that email, a reset link is on its way.
        </p>
      </section>
    );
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
      <label className="block space-y-2" htmlFor="forgot-password-email">
        <span className="text-sm font-medium">Email</span>
        <input
          {...register("email")}
          aria-describedby={errors.email ? "forgot-password-email-error" : undefined}
          aria-invalid={Boolean(errors.email)}
          autoComplete="email"
          className="h-12 w-full rounded-xl border border-border bg-background px-4 text-sm outline-none transition focus:border-white/40 focus:ring-2 focus:ring-white/10"
          id="forgot-password-email"
          placeholder="you@example.com"
          type="email"
        />
      </label>
      {errors.email ? (
        <p
          className="text-sm text-red-300"
          id="forgot-password-email-error"
          role="alert"
        >
          {errors.email.message}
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
        {isSubmitting ? "Sending reset link…" : "Send reset link"}
      </Button>
    </form>
  );
}
