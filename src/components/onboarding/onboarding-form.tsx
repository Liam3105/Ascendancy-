"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft, ArrowRight, Check, LoaderCircle } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { BrandMark } from "@/components/brand-mark";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { useProfile } from "@/hooks/use-user-data";
import { createClient } from "@/lib/supabase/client";
import type { ActivityLevel, GoalType, UnitPreference } from "@/types/database";

const schema = z.object({
  displayName: z.string().trim().min(2, "Enter the name you’d like to use.").max(80),
  dateOfBirth: z.string().min(1, "Choose your date of birth."),
  heightCm: z.coerce
    .number()
    .min(50, "Enter a height between 50 and 300 cm.")
    .max(300, "Enter a height between 50 and 300 cm."),
  startingWeight: z.coerce
    .number()
    .min(20, "Enter a valid starting weight.")
    .max(500, "Enter a valid starting weight."),
  targetWeight: z.coerce
    .number()
    .min(20, "Enter a valid goal weight.")
    .max(500, "Enter a valid goal weight."),
  targetDate: z.string().min(1, "Choose a goal date."),
  activityLevel: z.enum([
    "sedentary",
    "lightly_active",
    "moderately_active",
    "very_active",
    "athlete",
  ]),
  unitPreference: z.enum(["metric", "imperial"]),
});
type FormValues = z.infer<typeof schema>;

const activityLevels: Array<{ value: ActivityLevel; title: string; detail: string }> = [
  { value: "sedentary", title: "Mostly seated", detail: "Little planned movement" },
  {
    value: "lightly_active",
    title: "Lightly active",
    detail: "1–3 active days each week",
  },
  {
    value: "moderately_active",
    title: "Regularly active",
    detail: "3–5 active days each week",
  },
  { value: "very_active", title: "Very active", detail: "Training most days" },
  { value: "athlete", title: "Athlete", detail: "Intensive training or physical work" },
];

function fieldError(message?: string) {
  return message ? <p className="mt-2 text-sm text-red-300">{message}</p> : null;
}
function toKilograms(weight: number, unit: UnitPreference) {
  return unit === "imperial" ? weight / 2.2046226218 : weight;
}
function goalType(starting: number, target: number): GoalType {
  if (target < starting) return "weight_loss";
  if (target > starting) return "weight_gain";
  return "maintenance";
}

export function OnboardingForm() {
  const router = useRouter();
  const { user, isLoading: isAuthLoading, isConfigured } = useAuth();
  const { data: profile, isLoading: isProfileLoading } = useProfile(user?.id);
  const [step, setStep] = useState(1);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const {
    register,
    watch,
    setValue,
    trigger,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { activityLevel: "moderately_active", unitPreference: "metric" },
  });
  const unit = watch("unitPreference");
  const weightUnit = unit === "metric" ? "kg" : "lb";

  useEffect(() => {
    if (!isAuthLoading && isConfigured && !user) router.replace("/login");
  }, [isAuthLoading, isConfigured, router, user]);
  useEffect(() => {
    if (profile?.onboarding_completed) router.replace("/");
  }, [profile?.onboarding_completed, router]);

  async function nextStep() {
    const fields =
      step === 1
        ? (["displayName", "dateOfBirth", "heightCm"] as const)
        : step === 2
          ? (["startingWeight", "targetWeight", "targetDate"] as const)
          : (["activityLevel", "unitPreference"] as const);
    if (await trigger(fields)) setStep((current) => Math.min(3, current + 1));
  }
  async function onSubmit(values: FormValues) {
    if (!user) return;
    setSubmitError(null);
    const startingWeightKg = toKilograms(values.startingWeight, values.unitPreference);
    const targetWeightKg = toKilograms(values.targetWeight, values.unitPreference);
    const { error } = await createClient().rpc("complete_onboarding", {
      p_display_name: values.displayName,
      p_date_of_birth: values.dateOfBirth,
      p_height_cm: values.heightCm,
      p_starting_weight_kg: startingWeightKg,
      p_target_weight_kg: targetWeightKg,
      p_target_date: values.targetDate,
      p_activity_level: values.activityLevel,
      p_unit_preference: values.unitPreference,
      p_goal_type: goalType(startingWeightKg, targetWeightKg),
    });
    if (error) {
      setSubmitError(
        "We couldn’t save your setup. Your information is safe here—please try again.",
      );
      return;
    }
    router.replace("/");
    router.refresh();
  }

  if (!isConfigured)
    return (
      <main className="mx-auto grid min-h-dvh max-w-md place-items-center px-5">
        <section className="w-full rounded-2xl border border-border bg-card p-6">
          <BrandMark />
          <h1 className="mt-8 text-3xl font-semibold tracking-[-0.04em]">
            Connect Supabase to continue.
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Add your Supabase URL and publishable key to <code>.env.local</code>, then
            restart the app to begin onboarding.
          </p>
        </section>
      </main>
    );
  if (isAuthLoading || (user && isProfileLoading))
    return (
      <main className="grid min-h-dvh place-items-center">
        <LoaderCircle className="size-5 animate-spin text-muted-foreground" />
      </main>
    );
  if (!user) return null;

  return (
    <main className="mx-auto min-h-dvh max-w-xl px-5 py-6 sm:py-10">
      <header className="flex items-center justify-between">
        <Link aria-label="Ascendancy home" href="/">
          <BrandMark />
        </Link>
        <span className="text-xs font-medium text-muted-foreground">{step} of 3</span>
      </header>
      <div className="mt-10 h-1 overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full rounded-full bg-white transition-all duration-300"
          style={{ width: `${(step / 3) * 100}%` }}
        />
      </div>
      <form className="mt-10" noValidate onSubmit={handleSubmit(onSubmit)}>
        {step === 1 && (
          <section>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              The essentials
            </p>
            <h1 className="mt-3 text-4xl font-semibold tracking-[-0.04em]">
              Let’s make this yours.
            </h1>
            <p className="mt-4 max-w-lg leading-7 text-muted-foreground">
              A few details help us make each future signal meaningful.
            </p>
            <div className="mt-8 space-y-5">
              <label className="block space-y-2">
                <span className="text-sm font-medium">Your name</span>
                <input
                  {...register("displayName")}
                  autoComplete="name"
                  className="h-12 w-full rounded-xl border border-border bg-card px-4 text-sm outline-none transition focus:border-white/40 focus:ring-2 focus:ring-white/10"
                  placeholder="How should we address you?"
                />
              </label>
              {fieldError(errors.displayName?.message)}
              <label className="block space-y-2">
                <span className="text-sm font-medium">Date of birth</span>
                <input
                  {...register("dateOfBirth")}
                  className="h-12 w-full rounded-xl border border-border bg-card px-4 text-sm outline-none transition focus:border-white/40 focus:ring-2 focus:ring-white/10"
                  max={new Date().toISOString().slice(0, 10)}
                  type="date"
                />
              </label>
              {fieldError(errors.dateOfBirth?.message)}
              <label className="block space-y-2">
                <span className="text-sm font-medium">Height (cm)</span>
                <input
                  {...register("heightCm")}
                  className="h-12 w-full rounded-xl border border-border bg-card px-4 text-sm outline-none transition focus:border-white/40 focus:ring-2 focus:ring-white/10"
                  inputMode="decimal"
                  placeholder="e.g. 175"
                  type="number"
                />
              </label>
              {fieldError(errors.heightCm?.message)}
            </div>
          </section>
        )}
        {step === 2 && (
          <section>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Your direction
            </p>
            <h1 className="mt-3 text-4xl font-semibold tracking-[-0.04em]">
              A goal worth moving toward.
            </h1>
            <p className="mt-4 max-w-lg leading-7 text-muted-foreground">
              We store weights precisely and use this as your starting point, not a
              judgment.
            </p>
            <div className="mt-8 space-y-5">
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-2">
                  <span className="text-sm font-medium">
                    Starting weight ({weightUnit})
                  </span>
                  <input
                    {...register("startingWeight")}
                    className="h-12 w-full rounded-xl border border-border bg-card px-4 text-sm outline-none transition focus:border-white/40 focus:ring-2 focus:ring-white/10"
                    inputMode="decimal"
                    type="number"
                  />
                </label>
                <label className="block space-y-2">
                  <span className="text-sm font-medium">
                    Goal weight ({weightUnit})
                  </span>
                  <input
                    {...register("targetWeight")}
                    className="h-12 w-full rounded-xl border border-border bg-card px-4 text-sm outline-none transition focus:border-white/40 focus:ring-2 focus:ring-white/10"
                    inputMode="decimal"
                    type="number"
                  />
                </label>
              </div>
              {fieldError(
                errors.startingWeight?.message ?? errors.targetWeight?.message,
              )}
              <label className="block space-y-2">
                <span className="text-sm font-medium">Goal date</span>
                <input
                  {...register("targetDate")}
                  className="h-12 w-full rounded-xl border border-border bg-card px-4 text-sm outline-none transition focus:border-white/40 focus:ring-2 focus:ring-white/10"
                  min={new Date().toISOString().slice(0, 10)}
                  type="date"
                />
              </label>
              {fieldError(errors.targetDate?.message)}
            </div>
          </section>
        )}
        {step === 3 && (
          <section>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">
              Your rhythm
            </p>
            <h1 className="mt-3 text-4xl font-semibold tracking-[-0.04em]">
              Meet yourself where you are.
            </h1>
            <p className="mt-4 max-w-lg leading-7 text-muted-foreground">
              You can change these preferences whenever your life changes.
            </p>
            <div className="mt-8">
              <p className="text-sm font-medium">Activity level</p>
              <div className="mt-3 space-y-2">
                {activityLevels.map((level) => (
                  <label className="block cursor-pointer" key={level.value}>
                    <input
                      className="peer sr-only"
                      type="radio"
                      value={level.value}
                      {...register("activityLevel")}
                    />
                    <span className="flex rounded-xl border border-border bg-card p-4 transition peer-checked:border-white peer-checked:bg-white/[0.06]">
                      <span>
                        <span className="block text-sm font-medium">{level.title}</span>
                        <span className="mt-1 block text-sm text-muted-foreground">
                          {level.detail}
                        </span>
                      </span>
                      <Check className="ml-auto size-5 opacity-0 transition peer-checked:opacity-100" />
                    </span>
                  </label>
                ))}
              </div>
              {fieldError(errors.activityLevel?.message)}
              <p className="mt-7 text-sm font-medium">Weight unit</p>
              <div className="mt-3 grid grid-cols-2 gap-3">
                <button
                  className={`rounded-xl border p-4 text-left text-sm font-medium transition ${unit === "metric" ? "border-white bg-white text-black" : "border-border bg-card text-foreground"}`}
                  onClick={() => setValue("unitPreference", "metric")}
                  type="button"
                >
                  Kilograms <span className="block pt-1 text-xs opacity-65">kg</span>
                </button>
                <button
                  className={`rounded-xl border p-4 text-left text-sm font-medium transition ${unit === "imperial" ? "border-white bg-white text-black" : "border-border bg-card text-foreground"}`}
                  onClick={() => setValue("unitPreference", "imperial")}
                  type="button"
                >
                  Pounds <span className="block pt-1 text-xs opacity-65">lb</span>
                </button>
              </div>
            </div>
          </section>
        )}
        <div className="mt-10 flex items-center justify-between gap-3">
          {step > 1 ? (
            <Button
              onClick={() => setStep((current) => current - 1)}
              type="button"
              variant="ghost"
            >
              <ArrowLeft className="mr-2 size-4" />
              Back
            </Button>
          ) : (
            <span />
          )}
          {step < 3 ? (
            <Button onClick={nextStep} type="button">
              Continue <ArrowRight className="ml-2 size-4" />
            </Button>
          ) : (
            <Button disabled={isSubmitting} type="submit">
              {isSubmitting && <LoaderCircle className="mr-2 size-4 animate-spin" />}
              {isSubmitting ? "Saving your setup" : "Complete setup"}
            </Button>
          )}
        </div>
        {submitError && (
          <p aria-live="polite" className="mt-4 text-sm text-red-300">
            {submitError}
          </p>
        )}
      </form>
    </main>
  );
}
