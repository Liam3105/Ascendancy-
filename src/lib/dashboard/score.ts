import type { AscendancyScoreResult, ScoreBreakdownItem } from "@/lib/dashboard/types";

export interface ScoreInputs {
  weightLogged: boolean;
  calories: { current: number; target: number };
  protein: { current: number; target: number };
  workoutCompleted: boolean;
  steps: { current: number; target: number };
  water: { current: number; target: number };
}

function isCalorieTargetMet(current: number, target: number) {
  return current >= target * 0.8 && current <= target * 1.05;
}

function buildBreakdown(inputs: ScoreInputs): ScoreBreakdownItem[] {
  const entries: Array<Omit<ScoreBreakdownItem, "awarded"> & { complete: boolean }> = [
    {
      id: "weight",
      label: "Weight logged",
      points: 10,
      complete: inputs.weightLogged,
    },
    {
      id: "calories",
      label: "Calories on target",
      points: 20,
      complete: isCalorieTargetMet(inputs.calories.current, inputs.calories.target),
    },
    {
      id: "protein",
      label: "Protein target achieved",
      points: 20,
      complete: inputs.protein.current >= inputs.protein.target,
    },
    {
      id: "workout",
      label: "Workout completed",
      points: 25,
      complete: inputs.workoutCompleted,
    },
    {
      id: "steps",
      label: "Step target achieved",
      points: 15,
      complete: inputs.steps.current >= inputs.steps.target,
    },
    {
      id: "water",
      label: "Water target achieved",
      points: 10,
      complete: inputs.water.current >= inputs.water.target,
    },
  ];

  return entries.map(({ complete, points, ...entry }) => ({
    ...entry,
    points,
    complete,
    awarded: complete ? points : 0,
  }));
}

function getScoreStatus(score: number) {
  if (score >= 90) return "Excellent day";
  if (score >= 70) return "Strong day";
  if (score >= 45) return "Building momentum";
  return "Room to improve";
}

export function calculateAscendancyScore(inputs: ScoreInputs): AscendancyScoreResult {
  const breakdown = buildBreakdown(inputs);
  const score = breakdown.reduce((total, item) => total + item.awarded, 0);

  return { score, status: getScoreStatus(score), breakdown };
}
