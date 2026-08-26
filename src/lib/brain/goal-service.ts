import type { BrainGoal } from "@/lib/brain/types";

export function splitGoals(goals: BrainGoal[]) {
  const active = goals.filter((goal) => goal.status === "active");
  return {
    primary: active.find((goal) => goal.isPrimary) ?? active[0] ?? null,
    secondary: active.filter((goal) => !goal.isPrimary),
    history: goals
      .filter((goal) => goal.status !== "active")
      .sort((left, right) => right.startDate.localeCompare(left.startDate)),
  };
}

export function createGoalTransition(input: {
  currentGoals: BrainGoal[];
  nextGoal: Omit<BrainGoal, "id" | "status" | "completedDate">;
}) {
  const archivedGoalIds = input.currentGoals
    .filter(
      (goal) => goal.status === "active" && goal.isPrimary === input.nextGoal.isPrimary,
    )
    .map((goal) => goal.id);
  return {
    archivedGoalIds,
    nextGoal: { ...input.nextGoal, status: "active" as const, completedDate: null },
  };
}
