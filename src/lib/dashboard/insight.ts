import type {
  DailyInsightResult,
  DailyMission,
  WeightTrendSummary,
} from "@/lib/dashboard/types";

interface InsightInputs {
  trend: WeightTrendSummary;
  mission: DailyMission;
}

export function createDailyInsight({
  trend,
  mission,
}: InsightInputs): DailyInsightResult {
  const protein = mission.items.find((item) => item.id === "protein");
  const workout = mission.items.find((item) => item.id === "workout");

  if (
    protein &&
    protein.current < protein.target &&
    protein.target - protein.current <= 50
  ) {
    return {
      title: "Protein is within reach",
      body: `Another ${Math.ceil(protein.target - protein.current)}g will complete today’s protein target.`,
      tone: "positive",
    };
  }

  if (
    workout?.state === "not_started" &&
    mission.workoutName !== "No workout planned"
  ) {
    return {
      title: "Your session is still open",
      body: `${mission.workoutName} is waiting when you are ready to train.`,
      tone: "neutral",
    };
  }

  if ((trend.averageChangeKg ?? 0) < -0.05) {
    return {
      title: "Your weekly trend is moving down",
      body: "Your 7-day average is heading in the right direction. Keep your targets steady.",
      tone: "positive",
    };
  }

  if ((trend.changeSincePreviousKg ?? 0) > 0.15 && (trend.averageChangeKg ?? 0) <= 0) {
    return {
      title: "The weekly view is still steady",
      body: "Today’s weight is up slightly, but your 7-day trend remains stable or lower.",
      tone: "neutral",
    };
  }

  return {
    title: "Small actions shape the week",
    body: "Log the signals that matter today, then let the weekly trend tell the fuller story.",
    tone: "neutral",
  };
}
