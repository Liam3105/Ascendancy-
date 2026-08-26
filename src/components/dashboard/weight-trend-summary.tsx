"use client";

import { Minus, TrendingDown, TrendingUp, Weight } from "lucide-react";
import { EmptyState } from "@/components/dashboard/empty-state";
import { MetricCard } from "@/components/dashboard/metric-card";
import { WeightSparkline } from "@/components/dashboard/weight-sparkline";
import { formatWeight } from "@/lib/dashboard/data";
import type { DashboardUnits, WeightTrendSummary } from "@/lib/dashboard/types";

interface WeightTrendSummaryProps {
  trend: WeightTrendSummary;
  units: DashboardUnits;
}

function changeText(change: number | null, units: DashboardUnits) {
  if (change === null) return "No previous weigh-in";
  if (Math.abs(change) < 0.01) return "No change";
  const direction = change < 0 ? "down" : "up";
  return `${formatWeight(Math.abs(change), units)} ${direction}`;
}

function TrendIcon({ change }: { change: number | null }) {
  if (change === null || Math.abs(change) < 0.01) {
    return <Minus className="size-4 text-muted-foreground" />;
  }
  return change < 0 ? (
    <TrendingDown className="size-4 text-emerald-400" />
  ) : (
    <TrendingUp className="size-4 text-amber-300" />
  );
}

export function WeightTrendSummary({ trend, units }: WeightTrendSummaryProps) {
  if (!trend.latestWeightKg || trend.points.length < 2) {
    return (
      <section className="rounded-3xl border border-border bg-card p-5 sm:p-6">
        <div className="mb-4">
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
            Weight trend
          </p>
          <h2 className="mt-1 text-lg font-semibold tracking-tight">
            A clearer trend starts here
          </h2>
        </div>
        <EmptyState
          description="Log two or more weigh-ins to see your changes and seven-day average."
          icon={<Weight className="size-5" />}
          title="Your trend is waiting"
        />
      </section>
    );
  }

  const sparklinePoints = trend.points.slice(-7);
  const weeklyChange = trend.averageChangeKg;
  const weeklyTrend =
    weeklyChange === null || Math.abs(weeklyChange) < 0.01
      ? "flat"
      : weeklyChange < 0
        ? "down"
        : "up";

  return (
    <section className="rounded-3xl border border-border bg-card p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
            Weight trend
          </p>
          <h2 className="mt-1 text-lg font-semibold tracking-tight">
            The seven-day view
          </h2>
        </div>
        <WeightSparkline points={sparklinePoints} />
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3">
        <MetricCard
          detail={changeText(trend.changeSincePreviousKg, units)}
          label="Latest"
          trend={
            trend.changeSincePreviousKg !== null && trend.changeSincePreviousKg < 0
              ? "down"
              : "up"
          }
          value={formatWeight(trend.latestWeightKg, units)}
        />
        <MetricCard
          detail={changeText(weeklyChange, units)}
          label="7-day average"
          trend={weeklyTrend}
          value={
            trend.sevenDayAverageKg === null
              ? "—"
              : formatWeight(trend.sevenDayAverageKg, units)
          }
        />
      </div>

      <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground">
        <TrendIcon change={weeklyChange} />
        <span>
          {weeklyChange === null
            ? "Keep logging to compare week over week."
            : weeklyChange < 0
              ? "Your seven-day average is trending down."
              : weeklyChange > 0
                ? "Your seven-day average is trending up."
                : "Your seven-day average is holding steady."}
        </span>
      </div>
    </section>
  );
}
