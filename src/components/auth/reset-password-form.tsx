"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LoaderCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { PasswordInput } from "@/components/auth/password-input";
import { Button } from "@/components/ui/button";
import {
  mapAuthError,
  PASSWORD_MIN_LENGTH,
  SUPABASE_CONFIGURATION_MESSAGE,
} from "@/lib/auth/form-feedback";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

const schema = z
  .object({
    password: z
      .string()
      .min(PASSWORD_MIN_LENGTH, `Use at least ${PASSWORD_MIN_LENGTH} characters.`),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match.",
  });
type FormValues = z.infer<typeof schema>;

export function ResetPasswordForm() {
  const router = useRouter();
  const isConfigured = isSupabaseConfigured();
  const [submissionError, setSubmissionError] = useState<string | null>(null);
  const submissionLock = useRef(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema), shouldFocusError: true });

  async function onSubmit({ password }: FormValues) {
    if (submissionLock.current) return;
    if (!isConfigured) {
      setSubmissionError(SUPABASE_CONFIGURATION_MESSAGE);
      return;
    }
    submissionLock.current = true;
    setSubmissionError(null);
    try {
      const { error } = await createClient().auth.updateUser({ password });
      if (error) {
        setSubmissionError(mapAuthError(error, "reset"));
        return;
      }
      router.replace("/");
      router.refresh();
    } catch (error) {
      setSubmissionError(mapAuthError(error, "reset"));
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
      <label className="block space-y-2" htmlFor="reset-password">
        <span className="text-sm font-medium">New password</span>
        <PasswordInput
          {...register("password")}
          aria-describedby={
            errors.password ? "reset-password-error" : "reset-password-help"
          }
          aria-invalid={Boolean(errors.password)}
          autoComplete="new-password"
          id="reset-password"
        />
      </label>
      <p className="text-xs text-muted-foreground" id="reset-password-help">
        At least {PASSWORD_MIN_LENGTH} characters
      </p>
      {errors.password ? (
        <p className="text-sm text-red-300" id="reset-password-error" role="alert">
          {errors.password.message}
        </p>
      ) : null}
      <label className="block space-y-2" htmlFor="reset-confirm-password">
        <span className="text-sm font-medium">Confirm password</span>
        <PasswordInput
          {...register("confirmPassword")}
          aria-describedby={
            errors.confirmPassword ? "reset-confirm-password-error" : undefined
          }
          aria-invalid={Boolean(errors.confirmPassword)}
          autoComplete="new-password"
          id="reset-confirm-password"
        />
      </label>
      {errors.confirmPassword ? (
        <p
          className="text-sm text-red-300"
          id="reset-confirm-password-error"
          role="alert"
        >
          {errors.confirmPassword.message}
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
        {isSubmitting ? "Updating password…" : "Update password"}
      </Button>
    </form>
  );
}
