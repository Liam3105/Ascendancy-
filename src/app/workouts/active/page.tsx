import { ActiveWorkout } from "@/components/training/active-workout";

export const dynamic = "force-dynamic";

export default function ActiveWorkoutPage() {
  return <ActiveWorkout referenceDate={new Date().toISOString()} />;
}
