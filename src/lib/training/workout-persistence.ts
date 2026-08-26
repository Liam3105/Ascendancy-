import type {
  ActiveExercise,
  BlockStatistics,
  DeloadStrategy,
  TrainingSet,
} from "@/lib/training/types";

const KG_PER_LB = 0.45359237;

export type LoadUnit = "metric" | "imperial";

export interface WorkoutTimerState {
  durationSeconds: number;
  startedAt: string | null;
  isPaused: boolean;
  remainingSeconds: number;
}

export interface PersistedActiveWorkout {
  clientSessionId: string;
  userId: string;
  programmeId: string;
  blockId: string;
  trainingWeekId: string | null;
  trainingDayId: string;
  workoutName: string;
  blockNumber: number;
  weekNumber: number;
  startedAt: string;
  currentExerciseIndex: number;
  exercises: ActiveExercise[];
  note: string;
  timer: WorkoutTimerState | null;
  serverSessionId: string | null;
  updatedAt: string;
}

export interface WorkoutSummary {
  durationMinutes: number;
  exercisesCompleted: number;
  exercisesTotal: number;
  workingSets: number;
  totalRepetitions: number;
  totalVolumeKg: number;
  incompleteExercises: number;
}

function storageKey(userId: string) {
  return `ascendancy:active-workout:${userId}`;
}

export function createClientSessionId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (character) => {
        const random = Math.floor(Math.random() * 16);
        const value = character === "x" ? random : (random & 0x3) | 0x8;
        return value.toString(16);
      });
}

export function saveActiveWorkout(snapshot: PersistedActiveWorkout) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(
    storageKey(snapshot.userId),
    JSON.stringify({ ...snapshot, updatedAt: new Date().toISOString() }),
  );
}

export function loadActiveWorkout(userId: string): PersistedActiveWorkout | null {
  if (typeof window === "undefined") return null;
  const raw = window.localStorage.getItem(storageKey(userId));
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as PersistedActiveWorkout;
    if (
      !parsed.clientSessionId ||
      !parsed.startedAt ||
      !Array.isArray(parsed.exercises)
    )
      return null;
    return parsed;
  } catch {
    window.localStorage.removeItem(storageKey(userId));
    return null;
  }
}

export function clearActiveWorkout(userId: string) {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(storageKey(userId));
}

export function displayLoad(weightKg: number, unit: LoadUnit) {
  return unit === "imperial" ? weightKg / KG_PER_LB : weightKg;
}

export function storageLoad(weight: number, unit: LoadUnit) {
  return unit === "imperial" ? weight * KG_PER_LB : weight;
}

export function roundToLoadIncrement(weightKg: number, incrementKg = 2.5) {
  return Math.round(weightKg / incrementKg) * incrementKg;
}

export function recommendedLoad(
  previousWeightKg: number,
  incrementKg: number,
  shouldIncrease: boolean,
) {
  return roundToLoadIncrement(
    previousWeightKg + (shouldIncrease ? incrementKg : 0),
    incrementKg,
  );
}

export function isIdempotentCompletionSuccess(
  updated: boolean,
  existingStatus: string | null | undefined,
) {
  return updated || existingStatus === "completed";
}

export function calculateWorkoutSummary(
  exercises: ActiveExercise[],
  startedAt: string,
  finishedAt = new Date(),
): WorkoutSummary {
  const workingSets = exercises.flatMap((exercise) =>
    exercise.setsLogged.filter((set) => set.completed && !set.isWarmup),
  );
  const exercisesCompleted = exercises.filter((exercise) =>
    exercise.setsLogged.some((set) => set.completed && !set.isWarmup),
  ).length;
  const totalVolumeKg = workingSets.reduce(
    (total, set) => total + (set.weightKg ?? 0) * (set.repetitions ?? 0),
    0,
  );
  const totalRepetitions = workingSets.reduce(
    (total, set) => total + (set.repetitions ?? 0),
    0,
  );
  return {
    durationMinutes: Math.max(
      1,
      Math.round((finishedAt.getTime() - new Date(startedAt).getTime()) / 60_000),
    ),
    exercisesCompleted,
    exercisesTotal: exercises.length,
    workingSets: workingSets.length,
    totalRepetitions,
    totalVolumeKg: Math.round(totalVolumeKg),
    incompleteExercises: Math.max(0, exercises.length - exercisesCompleted),
  };
}

export function calculateBlockStatistics(input: {
  plannedSessions: number;
  completedSessions: number;
  productiveWeeks: number;
  currentWeek: number;
  completedWorkoutVolumesKg: number[];
  workingSets: TrainingSet[];
}): BlockStatistics {
  const workingRirs = input.workingSets
    .filter((set) => set.completed && !set.isWarmup && set.rir !== null)
    .map((set) => set.rir as number);
  return {
    plannedSessions: input.plannedSessions,
    completedSessions: input.completedSessions,
    adherencePercent:
      input.plannedSessions === 0
        ? 0
        : Math.round((input.completedSessions / input.plannedSessions) * 100),
    productiveWeeksCompleted: Math.min(
      Math.max(input.currentWeek - 1, 0),
      input.productiveWeeks,
    ),
    productiveWeeksRemaining: Math.max(
      input.productiveWeeks - (input.currentWeek - 1),
      0,
    ),
    totalVolumeKg: Math.round(
      input.completedWorkoutVolumesKg.reduce((total, volume) => total + volume, 0),
    ),
    averageRir:
      workingRirs.length === 0
        ? null
        : Math.round(
            (workingRirs.reduce((total, rir) => total + rir, 0) / workingRirs.length) *
              10,
          ) / 10,
  };
}

export function deriveDeloadExercise(
  exercise: ActiveExercise,
  strategy: DeloadStrategy,
  loadIncrementKg = 2.5,
): ActiveExercise {
  const baseWeight =
    exercise.previousPerformance?.weightKg ?? exercise.suggestedWeightKg;
  const reducedWeight =
    baseWeight === null || baseWeight === undefined
      ? null
      : roundToLoadIncrement(
          baseWeight * (1 - strategy.loadReductionPercent / 100),
          loadIncrementKg,
        );
  const reducedSets = Math.max(
    1,
    Math.round(exercise.sets * (1 - strategy.setReductionPercent / 100)),
  );
  return {
    ...exercise,
    sets: reducedSets,
    targetRir: strategy.targetRir,
    suggestedWeightKg: reducedWeight,
    setsLogged: Array.from({ length: reducedSets }, (_, index) => ({
      id: `${exercise.id}-deload-${index + 1}`,
      setNumber: index + 1,
      isWarmup: false,
      weightKg: reducedWeight,
      repetitions: exercise.repMin,
      rir: strategy.targetRir,
      rpe: null,
      completed: false,
    })),
  };
}
