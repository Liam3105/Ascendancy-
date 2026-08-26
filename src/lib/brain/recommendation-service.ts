import type { Recommendation, UserContext } from "@/lib/brain/types";

function endOfDay(referenceDate: Date) {
  const date = new Date(referenceDate);
  date.setHours(23, 59, 59, 999);
  return date.toISOString();
}

function inDays(referenceDate: Date, days: number) {
  const date = new Date(referenceDate);
  date.setDate(date.getDate() + days);
  return date.toISOString();
}

export function createRecommendations(
  context: UserContext,
  referenceDate = new Date(),
) {
  const recommendations: Recommendation[] = [];
  if (
    !context.weight.weightLoggedToday &&
    context.primaryGoal?.type === "body_weight"
  ) {
    recommendations.push({
      id: "log-weight",
      type: "log_weight",
      priority: "medium",
      title: "Log today’s weight",
      reason: "A consistent weigh-in makes the weekly trend more reliable.",
      action: { label: "Log weight", href: "/" },
      expiresAt: endOfDay(referenceDate),
      supportingReferences: ["weight_logs"],
    });
  }
  if (
    context.training.plannedSessions > context.training.completedSessions &&
    context.training.phase !== "review"
  ) {
    recommendations.push({
      id: "complete-workout",
      type: "complete_workout",
      priority: "high",
      title: "Complete your scheduled workout",
      reason: "Your current training block still has a planned session to complete.",
      action: { label: "Open workouts", href: "/workouts" },
      expiresAt: endOfDay(referenceDate),
      supportingReferences: ["training_sessions", "training_blocks"],
    });
  }
  if (
    context.nutrition.proteinTargetG !== null &&
    context.nutrition.averageProteinG !== null &&
    context.nutrition.averageProteinG < context.nutrition.proteinTargetG
  ) {
    recommendations.push({
      id: "protein-target",
      type: "protein_target",
      priority: "medium",
      title: "Protein is behind target",
      reason: `Your recent average is ${Math.round(context.nutrition.averageProteinG)}g against a ${Math.round(context.nutrition.proteinTargetG)}g target.`,
      action: { label: "Log nutrition", href: "/nutrition" },
      expiresAt: endOfDay(referenceDate),
      supportingReferences: ["nutrition_logs"],
    });
  }
  if (context.training.phase === "review") {
    recommendations.push({
      id: "block-review",
      type: "block_review",
      priority: "high",
      title: "Your block review is ready",
      reason: "Your deload is complete. Review the block before creating the next one.",
      action: { label: "Review block", href: "/workouts/review" },
      expiresAt: inDays(referenceDate, 7),
      supportingReferences: ["training_blocks"],
    });
  } else if (context.training.phase === "deload") {
    recommendations.push({
      id: "deload-week",
      type: "deload",
      priority: "medium",
      title: "Deload week is active",
      reason: "Keep the reduced training prescription so recovery can catch up.",
      action: { label: "Open workouts", href: "/workouts" },
      expiresAt: inDays(referenceDate, 7),
      supportingReferences: ["training_blocks"],
    });
  }
  if (context.weight.weeklyChangeKg !== null && context.weight.weeklyChangeKg < -0.05) {
    recommendations.push({
      id: "weight-trend-on-track",
      type: "weight_trend",
      priority: "low",
      title: "Your weight trend is moving down",
      reason: "Your seven-day average is lower than the previous seven-day average.",
      action: null,
      expiresAt: inDays(referenceDate, 7),
      supportingReferences: ["weight_logs"],
    });
  }
  if (!recommendations.length) {
    recommendations.push({
      id: "build-baseline",
      type: "insufficient_data",
      priority: "low",
      title: "Build your baseline",
      reason: "A few more check-ins will make recommendations more specific.",
      action: null,
      expiresAt: inDays(referenceDate, 7),
      supportingReferences: [],
    });
  }

  const priorityWeight = { high: 3, medium: 2, low: 1 } as const;
  return recommendations.sort(
    (left, right) => priorityWeight[right.priority] - priorityWeight[left.priority],
  );
}
