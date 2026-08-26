"use client";

import { useMemo, useState } from "react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Activity, ChevronDown, Trophy } from "lucide-react";
import { useAuth } from "@/hooks/use-auth";
import { useTrainingDataSource } from "@/hooks/use-training-data";

interface ExerciseHistoryViewProps {
  referenceDate: string;
}

export function ExerciseHistoryView({ referenceDate }: ExerciseHistoryViewProps) {
  const { user } = useAuth();
  const { data } = useTrainingDataSource(user?.id, new Date(referenceDate));
  const [exerciseId, setExerciseId] = useState<string | null>(null);
  const history = useMemo(
    () =>
      data?.exerciseHistory.find((item) => item.exerciseId === exerciseId) ??
      data?.exerciseHistory[0] ??
      null,
    [data?.exerciseHistory, exerciseId],
  );

  if (!history)
    return (
      <section className="rounded-3xl border border-border bg-card p-6 text-center text-sm text-muted-foreground">
        Complete a workout to build an exercise history.
      </section>
    );
  return (
    <div className="space-y-5 pb-2">
      <section>
        <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
          Exercise history
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-[-0.04em]">
          Progress that survives a programme change
        </h1>
      </section>
      <label className="relative block">
        <span className="sr-only">Choose exercise</span>
        <select
          className="h-12 w-full appearance-none rounded-xl border border-border bg-card px-3 text-sm outline-none focus:border-white/35"
          onChange={(event) => setExerciseId(event.target.value)}
          value={history.exerciseId}
        >
          {data?.exerciseHistory.map((item) => (
            <option key={item.exerciseId} value={item.exerciseId}>
              {item.exerciseName}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-4 size-4 text-muted-foreground" />
      </label>
      <section className="rounded-3xl border border-border bg-card p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
              {history.exerciseName}
            </p>
            <h2 className="mt-1 text-xl font-semibold tracking-tight">Recent volume</h2>
          </div>
          <Activity className="size-5 text-emerald-300" />
        </div>
        <div className="mt-5 grid grid-cols-3 gap-2.5">
          <div className="rounded-xl bg-white/[0.045] p-3">
            <p className="text-xs text-muted-foreground">Best load</p>
            <p className="mt-1 text-base font-semibold">
              {history.bestWeightKg.toFixed(1)} kg
            </p>
          </div>
          <div className="rounded-xl bg-white/[0.045] p-3">
            <p className="text-xs text-muted-foreground">Best reps</p>
            <p className="mt-1 text-base font-semibold">{history.bestRepetitions}</p>
          </div>
          <div className="rounded-xl bg-white/[0.045] p-3">
            <p className="text-xs text-muted-foreground">Best volume</p>
            <p className="mt-1 text-base font-semibold">
              {history.bestVolumeKg.toLocaleString()}
            </p>
          </div>
        </div>
        <div className="mt-5 h-56">
          <ResponsiveContainer height="100%" width="100%">
            <BarChart
              data={history.sessions}
              margin={{ top: 6, right: 4, left: -20, bottom: 0 }}
            >
              <XAxis
                axisLine={false}
                dataKey="date"
                tick={{ fill: "rgba(255,255,255,0.45)", fontSize: 11 }}
                tickFormatter={(value) =>
                  new Intl.DateTimeFormat("en-GB", {
                    day: "numeric",
                    month: "short",
                  }).format(new Date(`${value}T12:00:00`))
                }
                tickLine={false}
              />
              <YAxis
                axisLine={false}
                tick={{ fill: "rgba(255,255,255,0.45)", fontSize: 11 }}
                tickLine={false}
              />
              <Tooltip
                contentStyle={{
                  background: "#1b1d22",
                  border: "1px solid rgba(255,255,255,0.12)",
                  borderRadius: 12,
                }}
                formatter={(value: number) => [
                  `${value.toLocaleString()} kg`,
                  "Volume",
                ]}
              />
              <Bar dataKey="volumeKg" fill="#34d399" radius={[5, 5, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Appeared in {history.programmeBlocks.join(", ")}
        </p>
      </section>
      <section className="rounded-3xl border border-border bg-card p-5 sm:p-6">
        <div className="flex items-center gap-2">
          <Trophy className="size-4 text-amber-200" />
          <h2 className="text-lg font-semibold tracking-tight">Previous sessions</h2>
        </div>
        <div className="mt-4 divide-y divide-border">
          {[...history.sessions].reverse().map((session) => (
            <div
              className="flex items-center justify-between gap-3 py-3"
              key={session.date}
            >
              <div>
                <p className="text-sm font-medium">
                  {new Intl.DateTimeFormat("en-GB", {
                    day: "numeric",
                    month: "short",
                  }).format(new Date(`${session.date}T12:00:00`))}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {session.bestWeightKg.toFixed(1)} kg × {session.bestRepetitions} reps
                </p>
              </div>
              <p className="text-sm text-muted-foreground">
                {session.volumeKg.toLocaleString()} kg
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
