import {
  selectCoachContext,
  trainingContextFromDashboard,
} from "@/lib/brain/context-service";
import type {
  CoachContext as BrainCoachContext,
  CoachingTask,
  UserContext,
} from "@/lib/brain/types";
import type { TrainingDashboardData } from "@/lib/training/types";

/**
 * The training Coach receives a concise, task-specific Brain context rather than
 * raw health records or unrelated private notes.
 */
export type CoachContext = BrainCoachContext;

export function buildCoachContext(
  data: TrainingDashboardData | null,
  userContext: UserContext | null = null,
  task: CoachingTask = "programme_generation",
): CoachContext {
  if (userContext) return selectCoachContext(userContext, task);

  return {
    task,
    member: { firstName: null, age: null, primaryGoal: null, secondaryGoals: [] },
    training: trainingContextFromDashboard(data),
    nutrition: {
      calorieTarget: null,
      proteinTargetG: null,
      averageCalories: null,
      averageProteinG: null,
      proteinTargetDays: 0,
    },
    progress: {
      weight: {
        currentWeightKg: null,
        sevenDayAverageKg: null,
        previousSevenDayAverageKg: null,
        weeklyChangeKg: null,
        weightLoggedToday: false,
      },
      milestones: [],
    },
    recovery: {
      averageSleepHours: null,
      previousAverageSleepHours: null,
      averageEnergy: null,
    },
    memories: [],
    recentTimeline: [],
  };
}
