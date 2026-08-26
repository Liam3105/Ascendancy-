"use client";

import { useMemo, useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState } from "@/components/dashboard/empty-state";
import { dateKey, formatWeight, weightForDisplay } from "@/lib/dashboard/data";
import type { DashboardUnits, GoalSummary, WeightPoint } from "@/lib/dashboard/types";

type Range = "7D" | "30D" | "3M" | "6M" | "1Y";

const rangeDays: Record<Range, number> = {
  "7D": 7,
  "30D": 30,
  "3M": 91,
  "6M": 183,
  "1Y": 365,
};

interface WeightProgressChartProps {
  points: WeightPoint[];
  goal: GoalSummary | null;
  units: DashboardUnits;
  referenceDate: Date;
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

export function WeightProgressChart({
  points,
  goal,
  units,
  referenceDate,
}: WeightProgressChartProps) {
  const [range, setRange] = useState<Range>("30D");
  const data = useMemo(() => {
    const from = dateKey(addDays(referenceDate, -(rangeDays[range] - 1)));
    return points
      .filter((point) => point.date >= from)
      .map((point) => ({
        ...point,
        displayWeight: weightForDisplay(point.weight, units),
        displayAverage:
          point.rollingAverage === null
            ? null
            : weightForDisplay(point.rollingAverage, units),
      }));
  }, [points, range, referenceDate, units]);

  if (points.length < 2) {
    return (
      <section className="rounded-3xl border border-border bg-card p-5 sm:p-6">
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
          Weight progress
        </p>
        <h2 className="mt-1 text-xl font-semibold tracking-tight">Your longer view</h2>
        <EmptyState
          className="mt-5"
          description="Your daily weight and rolling average will appear here as you build your history."
          title="More entries will reveal the pattern"
        />
      </section>
    );
  }

  const targetWeight = goal ? weightForDisplay(goal.targetWeightKg, units) : undefined;
  const unit = units === "imperial" ? "lb" : "kg";

  return (
    <section className="min-w-0 rounded-3xl border border-border bg-card p-5 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
            Weight progress
          </p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight">
            Your longer view
          </h2>
        </div>
        <div
          aria-label="Weight chart range"
          className="grid grid-cols-5 rounded-xl bg-white/[0.045] p-1"
          role="group"
        >
          {(Object.keys(rangeDays) as Range[]).map((option) => (
            <button
              className={
                "min-h-8 rounded-lg px-2 text-xs font-medium transition " +
                (range === option
                  ? "bg-white/[0.12] text-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground")
              }
              key={option}
              onClick={() => setRange(option)}
              type="button"
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 h-64 min-w-0 sm:h-72">
        <ResponsiveContainer height="100%" width="100%">
          <LineChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -18 }}>
            <CartesianGrid
              stroke="rgba(255,255,255,0.07)"
              strokeDasharray="3 5"
              vertical={false}
            />
            <XAxis
              axisLine={false}
              dataKey="label"
              minTickGap={26}
              stroke="rgba(255,255,255,0.38)"
              tick={{ fill: "rgba(255,255,255,0.45)", fontSize: 11 }}
              tickLine={false}
            />
            <YAxis
              axisLine={false}
              domain={["dataMin - 1", "dataMax + 1"]}
              stroke="rgba(255,255,255,0.38)"
              tick={{ fill: "rgba(255,255,255,0.45)", fontSize: 11 }}
              tickFormatter={(value: number) => `${Math.round(value)}`}
              tickLine={false}
              width={34}
            />
            <Tooltip
              contentStyle={{
                background: "#1b1d22",
                border: "1px solid rgba(255,255,255,0.12)",
                borderRadius: "12px",
                boxShadow: "0 16px 36px rgba(0,0,0,0.28)",
              }}
              cursor={{ stroke: "rgba(255,255,255,0.18)", strokeDasharray: "3 3" }}
              formatter={(value: number, name: string) => [
                `${value.toFixed(1)} ${unit}`,
                name === "displayWeight" ? "Daily weight" : "7-day average",
              ]}
              labelStyle={{ color: "rgba(255,255,255,0.68)", fontSize: 12 }}
            />
            {targetWeight ? (
              <ReferenceLine
                ifOverflow="extendDomain"
                label={{ fill: "rgba(255,255,255,0.48)", fontSize: 10, value: "Goal" }}
                stroke="rgba(255,255,255,0.28)"
                strokeDasharray="4 4"
                y={targetWeight}
              />
            ) : null}
            <Line
              activeDot={{ fill: "#e5e7eb", r: 3, strokeWidth: 0 }}
              dataKey="displayWeight"
              dot={false}
              name="Daily weight"
              stroke="rgba(255,255,255,0.48)"
              strokeLinecap="round"
              strokeWidth={1.8}
              type="monotone"
            />
            <Line
              activeDot={{ fill: "#34d399", r: 4, strokeWidth: 0 }}
              connectNulls
              dataKey="displayAverage"
              dot={false}
              name="7-day average"
              stroke="#34d399"
              strokeLinecap="round"
              strokeWidth={2.4}
              type="monotone"
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-2 flex items-center gap-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <i className="block h-0.5 w-4 rounded-full bg-white/50" /> Daily weight
        </span>
        <span className="inline-flex items-center gap-1.5">
          <i className="block h-0.5 w-4 rounded-full bg-emerald-400" /> 7-day average
        </span>
        {goal ? (
          <span className="ml-auto">
            Goal: {formatWeight(goal.targetWeightKg, units)}
          </span>
        ) : null}
      </div>
    </section>
  );
}
