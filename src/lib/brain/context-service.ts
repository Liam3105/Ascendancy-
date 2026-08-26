import { selectRelevantMemories } from "@/lib/brain/memory-service";
import { splitGoals } from "@/lib/brain/goal-service";
import type {
  BrainGoal,
  BrainMemory,
  BrainMilestone,
  CoachContext,
  CoachingTask,
  TimelineEvent,
  TrainingContext,
  UserContext,
} from "@/lib/brain/types";
import type { TrainingDashboardData } from "@/lib/training/types";

export interface BrainContextSource {
  userId: string;
  profile: {
    displayName: string | null;
    dateOfBirth: string | null;
    unitPreference: "metric" | "imperial";
    activityLevel: string | null;
    onboardingCompleted: boolean;
  } | null;
  goals: BrainGoal[];
  weights: Array<{ loggedOn: string; weightKg: number }>;
  nutrition: Array<{
    loggedAt: string;
    calories: number | null;
    proteinG: number | null;
  }>;
  checkins: Array<{
    checkedInOn: string;
    sleepHours: number | null;
    energyLevel: number | null;
  }>;
  memories: BrainMemory[];
  milestones: BrainMilestone[];
  timeline: TimelineEvent[];
  training: TrainingDashboardData | null;
}

function average(values: number[]) {
  return values.length
    ? values.reduce((total, value) => total + value, 0) / values.length
    : null;
}

function dateKey(date: Date) {
  return date.toISOString().slice(0, 10);
}

function subtractDays(referenceDate: Date, days: number) {
  const date = new Date(referenceDate);
  date.setUTCDate(date.getUTCDate() - days);
  return dateKey(date);
}

export function calculateAge(dateOfBirth: string | null, referenceDate = new Date()) {
  if (!dateOfBirth) return null;
  const birthDate = new Date(`${dateOfBirth}T12:00:00Z`);
  if (Number.isNaN(birthDate.getTime()) || birthDate > referenceDate) return null;
  let age = referenceDate.getUTCFullYear() - birthDate.getUTCFullYear();
  const monthDifference = referenceDate.getUTCMonth() - birthDate.getUTCMonth();
  if (
    monthDifference < 0 ||
    (monthDifference === 0 && referenceDate.getUTCDate() < birthDate.getUTCDate())
  ) {
    age -= 1;
  }
  return age >= 0 && age <= 120 ? age : null;
}

export function trainingContextFromDashboard(
  data: TrainingDashboardData | null,
): TrainingContext {
  return {
    programmeName: data?.programme?.name ?? null,
    programmeGoal: data?.programme?.primaryGoal ?? null,
    blockNumber: data?.block?.number ?? null,
    weekNumber: data?.block?.currentWeek ?? null,
    phase: data?.block?.phase ?? null,
    plannedSessions: data?.statistics?.plannedSessions ?? 0,
    completedSessions: data?.statistics?.completedSessions ?? 0,
    adherencePercent: data?.statistics?.adherencePercent ?? null,
    totalVolumeKg: data?.statistics?.totalVolumeKg ?? 0,
    averageRir: data?.statistics?.averageRir ?? null,
    availability: [],
    preferredExercises: [],
    excludedExercises: [],
    priorityMuscles: data?.programme?.priorities ?? [],
  };
}

export function buildUserContext(
  source: BrainContextSource,
  referenceDate = new Date(),
): UserContext {
  const today = dateKey(referenceDate);
  const sortedWeights = [...source.weights].sort((left, right) =>
    left.loggedOn.localeCompare(right.loggedOn),
  );
  const latestWeight = sortedWeights.at(-1)?.weightKg ?? null;
  const lastSevenDays = sortedWeights.filter(
    (weight) =>
      weight.loggedOn >= subtractDays(referenceDate, 6) && weight.loggedOn <= today,
  );
  const priorSevenDays = sortedWeights.filter(
    (weight) =>
      weight.loggedOn >= subtractDays(referenceDate, 13) &&
      weight.loggedOn < subtractDays(referenceDate, 6),
  );
  const sevenDayAverageKg = average(lastSevenDays.map((weight) => weight.weightKg));
  const previousSevenDayAverageKg = average(
    priorSevenDays.map((weight) => weight.weightKg),
  );
  const recentNutrition = source.nutrition.filter(
    (entry) => entry.loggedAt.slice(0, 10) >= subtractDays(referenceDate, 6),
  );
  const nutritionByDay = new Map<string, { calories: number; proteinG: number }>();
  recentNutrition.forEach((entry) => {
    const key = entry.loggedAt.slice(0, 10);
    const current = nutritionByDay.get(key) ?? { calories: 0, proteinG: 0 };
    nutritionByDay.set(key, {
      calories: current.calories + (entry.calories ?? 0),
      proteinG: current.proteinG + (entry.proteinG ?? 0),
    });
  });
  const nutritionDays = [...nutritionByDay.values()];
  const recentCheckins = source.checkins.filter(
    (entry) => entry.checkedInOn >= subtractDays(referenceDate, 6),
  );
  const previousCheckins = source.checkins.filter(
    (entry) =>
      entry.checkedInOn >= subtractDays(referenceDate, 13) &&
      entry.checkedInOn < subtractDays(referenceDate, 6),
  );
  const { primary: primaryGoal, secondary: secondaryGoals } = splitGoals(source.goals);
  const proteinTargetG =
    typeof primaryGoal?.targetValue === "number" && primaryGoal.type === "nutrition"
      ? primaryGoal.targetValue
      : null;

  return {
    userId: source.userId,
    firstName: source.profile?.displayName?.trim().split(/\s+/)[0] ?? null,
    age: calculateAge(source.profile?.dateOfBirth ?? null, referenceDate),
    profile: source.profile
      ? {
          unitPreference: source.profile.unitPreference,
          activityLevel: source.profile.activityLevel,
          onboardingCompleted: source.profile.onboardingCompleted,
        }
      : null,
    primaryGoal,
    secondaryGoals,
    weight: {
      currentWeightKg: latestWeight,
      sevenDayAverageKg,
      previousSevenDayAverageKg,
      weeklyChangeKg:
        sevenDayAverageKg === null || previousSevenDayAverageKg === null
          ? null
          : Math.round((sevenDayAverageKg - previousSevenDayAverageKg) * 100) / 100,
      weightLoggedToday: sortedWeights.some((weight) => weight.loggedOn === today),
    },
    training: trainingContextFromDashboard(source.training),
    nutrition: {
      calorieTarget: null,
      proteinTargetG,
      averageCalories: average(nutritionDays.map((entry) => entry.calories)),
      averageProteinG: average(nutritionDays.map((entry) => entry.proteinG)),
      proteinTargetDays:
        proteinTargetG === null
          ? 0
          : nutritionDays.filter((entry) => entry.proteinG >= proteinTargetG).length,
    },
    recovery: {
      averageSleepHours: average(
        recentCheckins.flatMap((entry) =>
          entry.sleepHours === null ? [] : [entry.sleepHours],
        ),
      ),
      previousAverageSleepHours: average(
        previousCheckins.flatMap((entry) =>
          entry.sleepHours === null ? [] : [entry.sleepHours],
        ),
      ),
      averageEnergy: average(
        recentCheckins.flatMap((entry) =>
          entry.energyLevel === null ? [] : [entry.energyLevel],
        ),
      ),
    },
    memories: source.memories,
    milestones: [...source.milestones].sort((left, right) =>
      right.achievedAt.localeCompare(left.achievedAt),
    ),
    timeline: [...source.timeline].sort((left, right) =>
      right.occurredAt.localeCompare(left.occurredAt),
    ),
  };
}

const memoryCategoriesByTask: Record<
  CoachingTask,
  Parameters<typeof selectRelevantMemories>[1]
> = {
  general: undefined,
  programme_generation: [
    "training_preference",
    "exercise_preference",
    "exercise_dislike",
    "schedule",
    "equipment",
    "recovery_context",
  ],
  nutrition_coaching: ["nutrition_preference", "lifestyle_context", "goal_context"],
  exercise_swap: [
    "exercise_preference",
    "exercise_dislike",
    "equipment",
    "recovery_context",
  ],
  weekly_review: [
    "goal_context",
    "lifestyle_context",
    "recovery_context",
    "coaching_preference",
  ],
};

export function selectCoachContext(
  context: UserContext,
  task: CoachingTask = "general",
): CoachContext {
  const memories = selectRelevantMemories(
    context.memories,
    memoryCategoriesByTask[task],
  ).slice(0, 12);

  return {
    task,
    member: {
      firstName: context.firstName,
      age: context.age,
      primaryGoal: context.primaryGoal
        ? {
            title: context.primaryGoal.title,
            type: context.primaryGoal.type,
            targetValue: context.primaryGoal.targetValue,
            targetUnit: context.primaryGoal.targetUnit,
            targetDate: context.primaryGoal.targetDate,
          }
        : null,
      secondaryGoals: context.secondaryGoals.map((goal) => goal.title),
    },
    training: context.training,
    nutrition: context.nutrition,
    progress: {
      weight: context.weight,
      milestones: context.milestones.slice(0, 6).map((milestone) => ({
        code: milestone.code,
        title: milestone.title,
        achievedAt: milestone.achievedAt,
      })),
    },
    recovery: context.recovery,
    memories: memories.map((memory) => ({
      category: memory.category,
      key: memory.key,
      value: memory.value,
      confidence: memory.confidence,
      source: memory.source,
    })),
    recentTimeline: context.timeline.slice(0, 8).map((event) => ({
      type: event.type,
      title: event.title,
      occurredAt: event.occurredAt,
    })),
  };
}
