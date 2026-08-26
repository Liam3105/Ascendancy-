"use client";

import { Check, Circle } from "lucide-react";
import { ProgressRing } from "@/components/dashboard/progress-ring";
import type { AscendancyScoreResult } from "@/lib/dashboard/types";

interface AscendancyScoreProps {
  score: AscendancyScoreResult;
}

export function AscendancyScore({ score }: AscendancyScoreProps) {
  return (
    <section className="rounded-3xl border border-border bg-card p-5 sm:p-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
            Ascendancy score
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            A calm measure of today’s follow-through.
          </p>
        </div>
        <ProgressRing size={94} strokeWidth={8} value={score.score}>
          <div>
            <p className="text-2xl font-semibold tracking-tight">{score.score}</p>
            <p className="text-[10px] text-muted-foreground">of 100</p>
          </div>
        </ProgressRing>
      </div>

      <div className="mt-5 rounded-2xl bg-white/[0.045] px-4 py-3">
        <p className="text-sm font-medium text-foreground">{score.status}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Every completed target adds to the day.
        </p>
      </div>

      <div className="mt-4 divide-y divide-border">
        {score.breakdown.map((item) => (
          <div className="flex items-center justify-between gap-3 py-2.5" key={item.id}>
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className={
                  "grid size-5 place-items-center rounded-full " +
                  (item.complete
                    ? "bg-emerald-400/15 text-emerald-300"
                    : "text-muted-foreground")
                }
              >
                {item.complete ? (
                  <Check className="size-3" />
                ) : (
                  <Circle className="size-3" />
                )}
              </span>
              <span className="truncate text-sm text-muted-foreground">
                {item.label}
              </span>
            </div>
            <span
              className={
                item.complete
                  ? "text-sm font-medium text-emerald-300"
                  : "text-sm text-muted-foreground"
              }
            >
              {item.awarded}/{item.points}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
