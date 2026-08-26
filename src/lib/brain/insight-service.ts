import type { BrainInsight, UserContext } from "@/lib/brain/types";

export function createBrainInsights(context: UserContext) {
  const insights: BrainInsight[] = [];
  if (context.weight.weeklyChangeKg !== null) {
    const direction = context.weight.weeklyChangeKg < 0 ? "decreased" : "increased";
    insights.push({
      id: "weight-weekly-trend",
      category: "weight",
      title: "Weekly weight trend",
      body: `Your 7-day average ${direction} ${Math.abs(context.weight.weeklyChangeKg).toFixed(1)} kg.`,
      tone: context.weight.weeklyChangeKg < 0 ? "positive" : "neutral",
      supportingReferences: ["weight_logs"],
    });
  }
  if (context.training.adherencePercent !== null) {
    insights.push({
      id: "training-adherence",
      category: "training",
      title: "Training adherence",
      body: `Workout adherence is ${context.training.adherencePercent}% in this block.`,
      tone: context.training.adherencePercent >= 80 ? "positive" : "neutral",
      supportingReferences: ["training_sessions"],
    });
  }
  if (
    context.nutrition.proteinTargetG !== null &&
    context.nutrition.proteinTargetDays > 0
  ) {
    insights.push({
      id: "protein-consistency",
      category: "nutrition",
      title: "Protein consistency",
      body: `Protein target was met on ${context.nutrition.proteinTargetDays} recent day${context.nutrition.proteinTargetDays === 1 ? "" : "s"}.`,
      tone: context.nutrition.proteinTargetDays >= 5 ? "positive" : "neutral",
      supportingReferences: ["nutrition_logs"],
    });
  }
  if (
    context.recovery.averageSleepHours !== null &&
    context.recovery.previousAverageSleepHours !== null
  ) {
    const difference =
      context.recovery.averageSleepHours - context.recovery.previousAverageSleepHours;
    if (difference <= -0.5) {
      insights.push({
        id: "sleep-decline",
        category: "recovery",
        title: "Recovery has shifted",
        body: `Average sleep is down by ${Math.round(Math.abs(difference) * 60)} minutes compared with the previous week.`,
        tone: "neutral",
        supportingReferences: ["daily_checkins"],
      });
    }
  }
  return insights;
}
