import { Camera, Dumbbell, Plus, Scale, Utensils } from "lucide-react";

export type QuickAction = "weight" | "workout" | "nutrition" | "photo";

interface QuickActionsProps {
  onAction: (action: QuickAction) => void;
}

const actions: Array<{
  id: QuickAction;
  label: string;
  icon: typeof Scale;
}> = [
  { id: "weight", label: "Log weight", icon: Scale },
  { id: "workout", label: "Start workout", icon: Dumbbell },
  { id: "nutrition", label: "Log nutrition", icon: Utensils },
  { id: "photo", label: "Add photo", icon: Camera },
];

export function QuickActions({ onAction }: QuickActionsProps) {
  return (
    <section>
      <div className="mb-3 flex items-center justify-between">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted-foreground">
            Quick actions
          </p>
          <h2 className="mt-1 text-lg font-semibold tracking-tight">
            Keep the day moving
          </h2>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
        {actions.map((action) => {
          const Icon = action.icon;
          return (
            <button
              className="group flex min-h-24 flex-col items-start justify-between rounded-2xl border border-border bg-card p-3.5 text-left transition-colors hover:border-white/20 hover:bg-white/[0.045] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
              key={action.id}
              onClick={() => onAction(action.id)}
              type="button"
            >
              <span className="grid size-8 place-items-center rounded-xl bg-white/[0.06] text-muted-foreground transition-colors group-hover:text-foreground">
                <Icon className="size-4" />
              </span>
              <span className="flex w-full items-center justify-between gap-1 text-sm font-medium text-foreground">
                {action.label}
                <Plus className="size-3.5 text-muted-foreground" />
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}
