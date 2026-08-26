import type { BrainMilestone } from "@/lib/brain/types";

export interface MilestoneInputs {
  currentWeightKg: number | null;
  startingWeightKg: number | null;
  completedWorkouts: number;
  completedPlannedWorkouts: number;
  hasPersonalRecord: boolean;
}

const weightThresholdsKg = [2.27, 4.54, 11.34, 22.68, 34.02, 45.36];
const workoutThresholds = [1, 10, 25, 50, 100];

export function detectMilestoneCodes(input: MilestoneInputs) {
  const codes: string[] = [];
  const weightLostKg =
    input.currentWeightKg !== null && input.startingWeightKg !== null
      ? Math.max(0, input.startingWeightKg - input.currentWeightKg)
      : 0;
  weightThresholdsKg.forEach((threshold) => {
    if (weightLostKg >= threshold)
      codes.push(`weight-loss-${Math.round(threshold * 2.20462)}lb`);
  });
  workoutThresholds.forEach((threshold) => {
    if (input.completedWorkouts >= threshold) codes.push(`workouts-${threshold}`);
  });
  if (input.completedPlannedWorkouts >= 100) codes.push("planned-workouts-100");
  if (input.hasPersonalRecord) codes.push("first-pr");
  return codes;
}

export function unseenMilestoneCodes(
  input: MilestoneInputs,
  existing: BrainMilestone[],
) {
  const earned = new Set(existing.map((milestone) => milestone.code));
  return detectMilestoneCodes(input).filter((code) => !earned.has(code));
}
