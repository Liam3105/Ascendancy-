"use client";

import { motion } from "framer-motion";
import { CalendarDays, Target } from "lucide-react";
import { ProgressRing } from "@/components/dashboard/progress-ring";
import { formatWeight } from "@/lib/dashboard/data";
import type { DashboardUnits, GoalSummary } from "@/lib/dashboard/types";

interface GoalHeroCardProps {
  goal: GoalSummary;
  units: DashboardUnits;
}

function formatGoalDate(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(`${value}T12:00:00`));
}

export function GoalHeroCard({ goal, units }: GoalHeroCardProps) {
  const changeLabel = goal.direction === "gain" ? "Gained" : "Lost";
  const progressColor = goal.progress >= 70 ? "text-emerald-400" : "text-white";

  return (
    <motion.section
      animate={{ opacity: 1, y: 0 }}
      className="overflow-hidden rounded-3xl border border-white/[0.12] bg-card p-5 shadow-[0_24px_80px_rgba(0,0,0,0.24)] sm:p-7"
      initial={{ opacity: 0, y: 12 }}
      transition={{ duration: 0.45, ease: "easeOut" }}
    >
      <div className="flex items-start justify-between gap-5">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <Target className="size-3.5 text-emerald-400" />
            Active goal
          </div>
          <h2 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">
            {goal.name}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {goal.remainingKg > 0
              ? `${formatWeight(goal.remainingKg, units)} remaining`
              : "Goal reached — maintain the rhythm."}
          </p>
        </div>
        <ProgressRing
          className="-mr-1 -mt-1"
          size={94}
          strokeWidth={8}
          value={goal.progress}
        >
          <div>
            <p className={"text-lg font-semibold tracking-tight " + progressColor}>
              {Math.round(goal.progress)}%
            </p>
            <p className="text-[10px] text-muted-foreground">complete</p>
          </div>
        </ProgressRing>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3">
        <div className="rounded-2xl bg-white/[0.045] p-4">
          <p className="text-xs font-medium text-muted-foreground">Current</p>
          <p className="mt-2 text-xl font-semibold tracking-tight">
            {formatWeight(goal.currentWeightKg, units)}
          </p>
        </div>
        <div className="rounded-2xl bg-white/[0.045] p-4">
          <p className="text-xs font-medium text-muted-foreground">Goal</p>
          <p className="mt-2 text-xl font-semibold tracking-tight">
            {formatWeight(goal.targetWeightKg, units)}
          </p>
        </div>
      </div>

      <div className="mt-5 h-1.5 overflow-hidden rounded-full bg-white/[0.08]">
        <motion.div
          animate={{ width: `${goal.progress}%` }}
          className="h-full rounded-full bg-emerald-400"
          initial={{ width: 0 }}
          transition={{ duration: 0.8, delay: 0.12, ease: "easeOut" }}
        />
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-xs text-muted-foreground">
        <span>
          {formatWeight(goal.totalChangeKg, units)} {changeLabel.toLowerCase()} so far
        </span>
        {goal.targetDate ? (
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays className="size-3.5" />
            {formatGoalDate(goal.targetDate)}
            {goal.daysRemaining !== null ? ` · ${goal.daysRemaining}d left` : null}
          </span>
        ) : null}
      </div>
    </motion.section>
  );
}
