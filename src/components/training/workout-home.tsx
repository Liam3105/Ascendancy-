"use client";

import { motion } from "framer-motion";
import { useState } from "react";
import {
  BookOpen,
  CalendarDays,
  ChevronRight,
  Dumbbell,
  History,
  MessageCircle,
  Play,
  Sparkles,
} from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { TrainingEmptyState } from "@/components/training/training-empty-state";
import { useActiveWorkout } from "@/hooks/use-active-workout";
import { useAuth } from "@/hooks/use-auth";
import { useTrainingDataSource } from "@/hooks/use-training-data";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

interface WorkoutHomeProps {
  referenceDate: string;
}

function phaseLabel(phase: "productive" | "deload" | "review") {
  if (phase === "deload") return "Deload";
  if (phase === "review") return "Block review";
  return "Productive training";
}

export function WorkoutHome({ referenceDate }: WorkoutHomeProps) {
  const now = new Date(referenceDate);
  const { user } = useAuth();
  const { data, isLoading, reload } = useTrainingDataSource(user?.id, now);
  const activeWorkout = useActiveWorkout(user?.id);
  const [isUpdatingSchedule, setIsUpdatingSchedule] = useState(false);
  const [scheduleNotice, setScheduleNotice] = useState<string | null>(null);

  if (isLoading && !data) {
    return (
      <div className="h-72 animate-pulse rounded-3xl border border-border bg-card" />
    );
  }
  if (!data?.programme || !data.block) {
    if (activeWorkout.workout) {
      return (
        <section className="rounded-3xl border border-emerald-400/20 bg-card p-6 text-center sm:p-8">
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-emerald-300">
            Workout in progress
          </p>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">
            Resume {activeWorkout.workout.workoutName}
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Your sets, timer state, notes, and elapsed time are safely stored on this
            device.
          </p>
          <Button asChild className="mt-5 h-11">
            <Link href="/workouts/active">Resume workout</Link>
          </Button>
        </section>
      );
    }
    return <TrainingEmptyState />;
  }

  const { programme, block } = data;
  const productiveCompleted = data.statistics?.productiveWeeksCompleted ?? 0;
  const productiveRemaining = data.statistics?.productiveWeeksRemaining ?? 0;
  const blockProgress = Math.min(
    100,
    (productiveCompleted / block.productiveWeeks) * 100,
  );

  async function updateTodaySession(update: {
    status?: "skipped";
    scheduled_for?: string;
  }) {
    const sessionId = data?.activeWorkout?.sessionId;
    if (!sessionId || !user || !isSupabaseConfigured()) return;
    setIsUpdatingSchedule(true);
    try {
      const { error } = await createClient()
        .from("training_sessions")
        .update(update)
        .eq("id", sessionId)
        .eq("user_id", user.id)
        .eq("status", "planned");
      if (error) throw new Error(error.message);
      setScheduleNotice(
        update.status === "skipped"
          ? "Workout skipped. Your programme remains in place."
          : "Workout rescheduled.",
      );
      await reload();
    } catch (error) {
      setScheduleNotice(
        error instanceof Error ? error.message : "Unable to update this workout.",
      );
    } finally {
      setIsUpdatingSchedule(false);
    }
  }

  return (
    <div className="space-y-5 pb-2 sm:space-y-6">
      <motion.section
        animate={{ opacity: 1, y: 0 }}
        initial={{ opacity: 0, y: 8 }}
        transition={{ duration: 0.35 }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
              Training
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-[-0.04em]">
              Train with intent.
            </h1>
          </div>
          <Button asChild className="h-10" variant="ghost">
            <Link href="/workouts/coach">
              <MessageCircle className="mr-2 size-4" />
              Coach
            </Link>
          </Button>
        </div>
      </motion.section>

      {activeWorkout.workout ? (
        <section className="flex items-center justify-between gap-4 rounded-2xl border border-emerald-400/20 bg-emerald-400/[0.06] p-4">
          <div>
            <p className="text-sm font-medium text-emerald-100">Workout in progress</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Resume {activeWorkout.workout.workoutName} without losing your entries.
            </p>
          </div>
          <Button asChild className="shrink-0" size="default">
            <Link href="/workouts/active">Resume</Link>
          </Button>
        </section>
      ) : null}

      <motion.section
        animate={{ opacity: 1, y: 0 }}
        className="overflow-hidden rounded-3xl border border-white/[0.12] bg-card p-5 shadow-[0_22px_70px_rgba(0,0,0,0.2)] sm:p-7"
        initial={{ opacity: 0, y: 12 }}
        transition={{ delay: 0.06, duration: 0.4 }}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-emerald-300">
              {phaseLabel(block.phase)}
            </p>
            <h2 className="mt-2 text-xl font-semibold tracking-tight sm:text-2xl">
              {programme.name}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Block {block.number} · Week {block.currentWeek} of {block.productiveWeeks}
            </p>
          </div>
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-emerald-400/10 text-emerald-300">
            <Dumbbell className="size-5" />
          </span>
        </div>
        <div className="mt-6 h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
          <div
            className="h-full rounded-full bg-emerald-400"
            style={{ width: `${blockProgress}%` }}
          />
        </div>
        <div className="mt-3 flex flex-wrap justify-between gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span>{productiveCompleted} productive weeks completed</span>
          <span>{productiveRemaining} productive weeks remaining</span>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-border pt-5">
          <div>
            <p className="text-xs text-muted-foreground">Primary focus</p>
            <p className="mt-1 text-sm font-medium">
              {programme.priorities.join(" + ") || "Balanced training"}
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">Next phase</p>
            <p className="mt-1 text-sm font-medium">
              {block.phase === "deload" ? "Block review" : "1 deload week"}
            </p>
          </div>
        </div>
      </motion.section>

      {block.phase === "deload" ? (
        <section className="rounded-3xl border border-amber-300/20 bg-amber-300/[0.06] p-5">
          <div className="flex gap-3">
            <Sparkles className="mt-0.5 size-4 shrink-0 text-amber-200" />
            <div>
              <p className="font-medium text-amber-100">Deload Week</p>
              <p className="mt-1 text-sm leading-6 text-muted-foreground">
                This week reduces accumulated fatigue so you can begin your next
                training block recovered and ready to progress.
              </p>
              <p className="mt-2 text-xs text-amber-100/80">
                {block.deloadStrategy.setReductionPercent}% fewer working sets ·{" "}
                {block.deloadStrategy.loadReductionPercent}% less load ·{" "}
                {block.deloadStrategy.targetRir} RIR
              </p>
            </div>
          </div>
        </section>
      ) : null}

      <section className="rounded-3xl border border-border bg-card p-5 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
              Today’s workout
            </p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight">
              {data.today?.name ?? "Recovery day"}
            </h2>
          </div>
          <span className="rounded-full bg-white/[0.06] px-3 py-1.5 text-xs text-muted-foreground">
            {data.today?.estimatedMinutes ?? 0} min
          </span>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          {data.today?.focus ??
            "Use the day to recover, walk, and prepare for your next session."}
        </p>
        {data.today ? (
          <>
            <Button asChild className="mt-5 h-12 w-full">
              <Link href="/workouts/active">
                <Play className="mr-2 size-4 fill-current" />
                Start workout
              </Link>
            </Button>
            {isSupabaseConfigured() ? (
              <div className="mt-3 flex items-center justify-between gap-3">
                <label className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
                  Move to
                  <input
                    className="h-9 min-w-0 rounded-lg border border-border bg-black/20 px-2 text-xs text-foreground outline-none"
                    defaultValue={now.toISOString().slice(0, 10)}
                    disabled={isUpdatingSchedule}
                    min={now.toISOString().slice(0, 10)}
                    onChange={(event) =>
                      void updateTodaySession({ scheduled_for: event.target.value })
                    }
                    type="date"
                  />
                </label>
                <button
                  className="min-h-9 shrink-0 px-2 text-xs text-muted-foreground hover:text-foreground disabled:opacity-50"
                  disabled={isUpdatingSchedule}
                  onClick={() => void updateTodaySession({ status: "skipped" })}
                  type="button"
                >
                  Skip
                </button>
              </div>
            ) : null}
            {scheduleNotice ? (
              <p className="mt-2 text-xs text-muted-foreground">{scheduleNotice}</p>
            ) : null}
          </>
        ) : null}
      </section>

      <section className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">This week</p>
          <p className="mt-2 text-2xl font-semibold tracking-tight">
            {data.completedSessionsThisWeek}/{data.plannedSessionsThisWeek}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">sessions completed</p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">Next up</p>
          <p className="mt-2 truncate text-lg font-semibold tracking-tight">
            {data.nextWorkout?.name ?? "Block review"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            {data.nextWorkout?.focus ?? "Review training"}
          </p>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {(
          [
            { href: "/workouts/coach", label: "Talk to Coach", icon: MessageCircle },
            { href: "/workouts/history", label: "History", icon: History },
            { href: "/workouts/library", label: "Exercise Library", icon: BookOpen },
            { href: "/workouts/review", label: "Block review", icon: CalendarDays },
          ] as const
        ).map(({ href, label, icon: Icon }) => (
          <Link
            className="group flex min-h-24 flex-col justify-between rounded-2xl border border-border bg-card p-3.5 transition hover:border-white/20 hover:bg-white/[0.04]"
            href={href}
            key={label}
          >
            <Icon className="size-4 text-muted-foreground group-hover:text-foreground" />
            <span className="flex items-center justify-between gap-1 text-sm font-medium">
              {label}
              <ChevronRight className="size-3.5 text-muted-foreground" />
            </span>
          </Link>
        ))}
      </section>
    </div>
  );
}
