import { Check, Droplets, Dumbbell, Flame, Footprints, Utensils } from "lucide-react";
import type { ComponentType } from "react";
import type { MissionMetric } from "@/lib/dashboard/types";

const icons: Record<MissionMetric["id"], ComponentType<{ className?: string }>> = {
  workout: Dumbbell,
  calories: Flame,
  protein: Utensils,
  steps: Footprints,
  water: Droplets,
};

interface MissionItemProps {
  item: MissionMetric;
}

export function MissionItem({ item }: MissionItemProps) {
  const Icon = icons[item.id];
  const percentage = Math.min(100, Math.round((item.current / item.target) * 100));
  const complete = item.state === "complete";

  return (
    <div className="rounded-2xl bg-white/[0.035] p-3.5">
      <div className="flex items-center gap-3">
        <div
          className={
            "grid size-9 shrink-0 place-items-center rounded-xl " +
            (complete
              ? "bg-emerald-400/15 text-emerald-300"
              : "bg-white/[0.06] text-muted-foreground")
          }
        >
          {complete ? <Check className="size-4" /> : <Icon className="size-4" />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-sm font-medium text-foreground">{item.label}</p>
            <p
              className={
                complete ? "text-xs text-emerald-300" : "text-xs text-muted-foreground"
              }
            >
              {complete ? "Complete" : item.detail}
            </p>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
            <div
              className={
                "h-full rounded-full " + (complete ? "bg-emerald-400" : "bg-white/50")
              }
              style={{ width: `${percentage}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
