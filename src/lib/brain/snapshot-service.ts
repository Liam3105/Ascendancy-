import type {
  LongTermSummary,
  Recommendation,
  WeeklySnapshot,
} from "@/lib/brain/types";

export interface SnapshotSource {
  weights: Array<{ date: string; weightKg: number }>;
  workouts: Array<{
    date: string;
    completed: boolean;
    volumeKg: number;
    personalRecords?: number;
  }>;
  nutrition: Array<{
    date: string;
    calories: number | null;
    proteinG: number | null;
    steps?: number | null;
    waterLitres?: number | null;
  }>;
  checkins: Array<{ date: string; sleepHours: number | null }>;
  photos: Array<{ id: string; capturedOn: string; type: string | null }>;
}

function average(values: Array<number | null | undefined>) {
  const defined = values.filter(
    (value): value is number => value !== null && value !== undefined,
  );
  return defined.length
    ? Math.round(
        (defined.reduce((total, value) => total + value, 0) / defined.length) * 10,
      ) / 10
    : null;
}

export function buildWeeklySnapshot(input: {
  source: SnapshotSource;
  weekStart: string;
  weekEnd: string;
  recommendations: Recommendation[];
}): WeeklySnapshot {
  const inWeek = <T extends { date: string }>(records: T[]) =>
    records.filter(
      (record) => record.date >= input.weekStart && record.date <= input.weekEnd,
    );
  const weights = inWeek(input.source.weights);
  const workouts = inWeek(input.source.workouts);
  const nutrition = inWeek(input.source.nutrition);
  const checkins = inWeek(input.source.checkins);
  const photos = input.source.photos.filter(
    (photo) => photo.capturedOn >= input.weekStart && photo.capturedOn <= input.weekEnd,
  );
  const completedWorkouts = workouts.filter((workout) => workout.completed);
  const startingWeightKg = weights.at(0)?.weightKg ?? null;
  const endingWeightKg = weights.at(-1)?.weightKg ?? null;
  const plannedWorkouts = workouts.length;
  return {
    weekStart: input.weekStart,
    weekEnd: input.weekEnd,
    startingWeightKg,
    endingWeightKg,
    averageWeightKg: average(weights.map((weight) => weight.weightKg)),
    weightTrendKg:
      startingWeightKg === null || endingWeightKg === null
        ? null
        : Math.round((endingWeightKg - startingWeightKg) * 10) / 10,
    plannedWorkouts,
    completedWorkouts: completedWorkouts.length,
    workoutAdherencePercent:
      plannedWorkouts === 0
        ? null
        : Math.round((completedWorkouts.length / plannedWorkouts) * 100),
    personalRecords: completedWorkouts.reduce(
      (total, workout) => total + (workout.personalRecords ?? 0),
      0,
    ),
    totalTrainingVolumeKg: Math.round(
      completedWorkouts.reduce((total, workout) => total + workout.volumeKg, 0),
    ),
    averageCalories: average(nutrition.map((entry) => entry.calories)),
    averageProteinG: average(nutrition.map((entry) => entry.proteinG)),
    averageSteps: average(nutrition.map((entry) => entry.steps)),
    averageSleepHours: average(checkins.map((entry) => entry.sleepHours)),
    averageWaterLitres: average(nutrition.map((entry) => entry.waterLitres)),
    progressPhotoReferences: photos.map((photo) => ({
      id: photo.id,
      capturedOn: photo.capturedOn,
      type: photo.type,
    })),
    majorWins: [
      ...(completedWorkouts.length
        ? [
            `Completed ${completedWorkouts.length} workout${completedWorkouts.length === 1 ? "" : "s"}.`,
          ]
        : []),
      ...(endingWeightKg !== null &&
      startingWeightKg !== null &&
      endingWeightKg < startingWeightKg
        ? ["Weekly average weight moved down."]
        : []),
    ],
    recommendations: input.recommendations,
  };
}

export function buildLongTermSummary(input: {
  period: LongTermSummary["period"];
  source: SnapshotSource;
  startDate: string | null;
  endDate: string;
}): LongTermSummary {
  const filtered = <T extends { date: string }>(records: T[]) =>
    records.filter(
      (record) =>
        (!input.startDate || record.date >= input.startDate) &&
        record.date <= input.endDate,
    );
  const weights = filtered(input.source.weights);
  const workouts = filtered(input.source.workouts).filter(
    (workout) => workout.completed,
  );
  const nutrition = filtered(input.source.nutrition);
  const checkins = filtered(input.source.checkins);
  return {
    period: input.period,
    startDate: input.startDate,
    endDate: input.endDate,
    completedWorkouts: workouts.length,
    trainingVolumeKg: Math.round(
      workouts.reduce((total, workout) => total + workout.volumeKg, 0),
    ),
    weightChangeKg:
      weights.length >= 2
        ? Math.round((weights.at(-1)!.weightKg - weights[0].weightKg) * 10) / 10
        : null,
    averageProteinG: average(nutrition.map((entry) => entry.proteinG)),
    averageSleepHours: average(checkins.map((entry) => entry.sleepHours)),
  };
}
