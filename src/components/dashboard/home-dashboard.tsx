"use client";

import { motion } from "framer-motion";
import { Target } from "lucide-react";
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { AscendancyScore } from "@/components/dashboard/ascendancy-score";
import { DailyInsight } from "@/components/dashboard/daily-insight";
import { EmptyState } from "@/components/dashboard/empty-state";
import { GoalHeroCard } from "@/components/dashboard/goal-hero-card";
import { QuickCaptureDialog } from "@/components/dashboard/quick-capture-dialog";
import { QuickActions, type QuickAction } from "@/components/dashboard/quick-actions";
import { TodayMission } from "@/components/dashboard/today-mission";
import { WeightProgressChart } from "@/components/dashboard/weight-progress-chart";
import { WeightTrendSummary } from "@/components/dashboard/weight-trend-summary";
import { useAuth } from "@/hooks/use-auth";
import { useBrainData } from "@/hooks/use-brain-data";
import {
  useGoals,
  useNutritionLogs,
  useProfile,
  useProgressPhotos,
  useWeightLogs,
  useWorkouts,
  useWorkoutSessions,
} from "@/hooks/use-user-data";
import {
  buildDashboardData,
  createDemoDashboardRecords,
  createEmptyDashboardRecords,
  dateKey,
  isDevelopmentDashboardDemoEnabled,
  weightFromDisplay,
} from "@/lib/dashboard/data";
import { createBrainInsights } from "@/lib/brain/insight-service";
import { createClient } from "@/lib/supabase/client";

interface HomeDashboardProps {
  referenceDate: string;
}

function getGreeting(date: Date) {
  const hour = date.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function formatCurrentDate(date: Date) {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
}

export function HomeDashboard({ referenceDate }: HomeDashboardProps) {
  const router = useRouter();
  const now = useMemo(() => new Date(referenceDate), [referenceDate]);
  const { user, isConfigured } = useAuth();
  const profile = useProfile(user?.id);
  const goals = useGoals(user?.id);
  const weightLogs = useWeightLogs(user?.id);
  const nutritionLogs = useNutritionLogs(user?.id);
  const workouts = useWorkouts(user?.id);
  const workoutSessions = useWorkoutSessions(user?.id);
  const progressPhotos = useProgressPhotos(user?.id);
  const brain = useBrainData(user?.id, null, now);
  const [captureAction, setCaptureAction] = useState<Exclude<
    QuickAction,
    "workout"
  > | null>(null);

  const dashboard = useMemo(() => {
    const isDemo = !isConfigured && isDevelopmentDashboardDemoEnabled();
    const source = isConfigured
      ? {
          profile: profile.data,
          goals: goals.data ?? [],
          weightLogs: weightLogs.data ?? [],
          nutritionLogs: nutritionLogs.data ?? [],
          workouts: workouts.data ?? [],
          workoutSessions: workoutSessions.data ?? [],
        }
      : isDemo
        ? createDemoDashboardRecords(now)
        : createEmptyDashboardRecords();

    return buildDashboardData(source, now, { isDemo });
  }, [
    goals.data,
    isConfigured,
    now,
    nutritionLogs.data,
    profile.data,
    weightLogs.data,
    workoutSessions.data,
    workouts.data,
  ]);

  function handleAction(action: QuickAction) {
    if (action === "workout") {
      router.push("/workouts");
      return;
    }
    setCaptureAction(action);
  }

  async function logWeight(value: number) {
    const weightKg = weightFromDisplay(value, dashboard.units);
    const nextLog = {
      logged_on: dateKey(now),
      weight_kg: weightKg,
    };

    if (!isConfigured || !user) {
      throw new Error("Connect Supabase and sign in before logging your weight.");
    }
    const { error } = await createClient().from("weight_logs").insert({
      user_id: user.id,
      logged_on: nextLog.logged_on,
      weight_kg: nextLog.weight_kg,
    });
    if (error) throw new Error(error.message);
    await weightLogs.reload();
  }

  async function logNutrition(calories: number, protein: number) {
    const nextLog = {
      logged_at: `${dateKey(now)}T12:00:00`,
      calories,
      protein_g: protein,
    };

    if (!isConfigured || !user) {
      throw new Error("Connect Supabase and sign in before logging nutrition.");
    }
    const { error } = await createClient().from("nutrition_logs").insert({
      user_id: user.id,
      food_name: "Quick dashboard log",
      meal_type: "snack",
      logged_at: nextLog.logged_at,
      calories: nextLog.calories,
      protein_g: nextLog.protein_g,
    });
    if (error) throw new Error(error.message);
    await nutritionLogs.reload();
  }

  async function addProgressPhoto(file: File) {
    if (!isConfigured || !user) {
      throw new Error("Connect Supabase and sign in before adding a progress photo.");
    }
    const fileExtension = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const fileName =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}`;
    const storagePath = `${user.id}/${fileName}.${fileExtension}`;
    const supabase = createClient();
    const { error: uploadError } = await supabase.storage
      .from("progress-photos")
      .upload(storagePath, file, { contentType: file.type, upsert: false });
    if (uploadError) throw new Error(uploadError.message);

    const { error: recordError } = await supabase.from("progress_photos").insert({
      user_id: user.id,
      storage_path: storagePath,
      captured_on: dateKey(now),
    });
    if (recordError) throw new Error(recordError.message);
    await progressPhotos.reload();
    return "saved" as const;
  }

  const greeting = dashboard.firstName
    ? `${getGreeting(now)}, ${dashboard.firstName}`
    : getGreeting(now);
  const dailyInsight = useMemo(() => {
    const brainInsight = brain.data ? createBrainInsights(brain.data)[0] : null;
    return brainInsight
      ? {
          title: brainInsight.title,
          body: brainInsight.body,
          tone: brainInsight.tone,
        }
      : dashboard.insight;
  }, [brain.data, dashboard.insight]);

  return (
    <div className="space-y-5 pb-2 sm:space-y-6">
      <motion.section
        animate={{ opacity: 1, y: 0 }}
        initial={{ opacity: 0, y: 8 }}
        transition={{ duration: 0.35, ease: "easeOut" }}
      >
        <div className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-[0.18em] text-muted-foreground">
          <span className="size-1.5 rounded-full bg-emerald-400" />
          Ascendancy / Today
        </div>
        <h1 className="mt-3 text-3xl font-semibold tracking-[-0.04em] text-foreground sm:text-4xl">
          {greeting}
        </h1>
        <p className="mt-1.5 text-sm text-muted-foreground">{formatCurrentDate(now)}</p>
      </motion.section>

      {dashboard.goal ? (
        <GoalHeroCard goal={dashboard.goal} units={dashboard.units} />
      ) : (
        <section className="rounded-3xl border border-border bg-card p-5 sm:p-6">
          <EmptyState
            description="Set an active weight goal during onboarding to see your progress, pace, and target date here."
            icon={<Target className="size-5" />}
            title="Your goal will lead the dashboard"
          />
        </section>
      )}

      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
        <WeightTrendSummary trend={dashboard.trend} units={dashboard.units} />
        <AscendancyScore score={dashboard.score} />
      </div>

      <TodayMission mission={dashboard.mission} />

      <QuickActions onAction={handleAction} />

      <WeightProgressChart
        goal={dashboard.goal}
        points={dashboard.trend.points}
        referenceDate={now}
        units={dashboard.units}
      />

      <DailyInsight insight={dailyInsight} />

      <QuickCaptureDialog
        action={captureAction}
        onClose={() => setCaptureAction(null)}
        onLogNutrition={logNutrition}
        onLogWeight={logWeight}
        onPhotoSelected={addProgressPhoto}
        units={dashboard.units}
      />
    </div>
  );
}
