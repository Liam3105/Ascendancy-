import { Lightbulb } from "lucide-react";
import type { DailyInsightResult } from "@/lib/dashboard/types";

interface DailyInsightProps {
  insight: DailyInsightResult;
}

export function DailyInsight({ insight }: DailyInsightProps) {
  return (
    <section className="rounded-3xl border border-border bg-card p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span
          className={
            "grid size-10 shrink-0 place-items-center rounded-2xl " +
            (insight.tone === "positive"
              ? "bg-emerald-400/10 text-emerald-300"
              : "bg-amber-300/10 text-amber-200")
          }
        >
          <Lightbulb className="size-4" />
        </span>
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
            Today’s insight
          </p>
          <h2 className="mt-2 text-base font-semibold tracking-tight">
            {insight.title}
          </h2>
          <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
            {insight.body}
          </p>
        </div>
      </div>
    </section>
  );
}
