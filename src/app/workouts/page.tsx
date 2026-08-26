import { AppShell } from "@/components/layout/app-shell";
import { WorkoutHome } from "@/components/training/workout-home";

export const dynamic = "force-dynamic";

export default function WorkoutsPage() {
  return (
    <AppShell>
      <WorkoutHome referenceDate={new Date().toISOString()} />
    </AppShell>
  );
}
