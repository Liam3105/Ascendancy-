import { AppShell } from "@/components/layout/app-shell";
import { ExerciseHistoryView } from "@/components/training/exercise-history";

export const dynamic = "force-dynamic";

export default function WorkoutHistoryPage() {
  return (
    <AppShell>
      <ExerciseHistoryView referenceDate={new Date().toISOString()} />
    </AppShell>
  );
}
