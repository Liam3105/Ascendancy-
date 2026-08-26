import { cn } from "@/lib/utils";

interface MetricCardProps {
  label: string;
  value: string;
  detail?: string;
  trend?: "up" | "down" | "flat";
  className?: string;
}

export function MetricCard({
  label,
  value,
  detail,
  trend,
  className,
}: MetricCardProps) {
  const trendColor =
    trend === "down"
      ? "text-emerald-400"
      : trend === "up"
        ? "text-amber-300"
        : "text-muted-foreground";

  return (
    <div className={cn("rounded-2xl border border-border bg-card/70 p-4", className)}>
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-2 text-xl font-semibold tracking-tight text-foreground">
        {value}
      </p>
      {detail ? <p className={cn("mt-1 text-xs", trendColor)}>{detail}</p> : null}
    </div>
  );
}
