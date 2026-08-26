import { CheckCircle2 } from "lucide-react";
import { MissionItem } from "@/components/dashboard/mission-item";
import type { DailyMission } from "@/lib/dashboard/types";

interface TodayMissionProps {
  mission: DailyMission;
}

export function TodayMission({ mission }: TodayMissionProps) {
  const completeCount = mission.items.filter(
    (item) => item.state === "complete",
  ).length;

  return (
    <section className="rounded-3xl border border-border bg-card p-5 shadow-[0_16px_44px_rgba(0,0,0,0.14)] sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
            Today’s mission
          </p>
          <h2 className="mt-1 text-xl font-semibold tracking-tight">
            What matters today
          </h2>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-white/[0.03] px-2.5 py-1 text-xs text-muted-foreground">
          <CheckCircle2 className="size-3.5 text-emerald-400" />
          {completeCount}/{mission.items.length}
        </span>
      </div>
      <div className="mt-5 space-y-2.5">
        {mission.items.map((item) => (
          <MissionItem item={item} key={item.id} />
        ))}
      </div>
    </section>
  );
}
