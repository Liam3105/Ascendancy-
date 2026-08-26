import { describe, expect, it } from "vitest";
import { getProgressionSignal } from "@/lib/training/engine";
import {
  buildExerciseHistory,
  previousPerformanceByExercise,
} from "@/lib/training/history";
import type { ActiveExercise, TrainingSet } from "@/lib/training/types";
import {
  calculateBlockStatistics,
  calculateWorkoutSummary,
  clearActiveWorkout,
  deriveDeloadExercise,
  displayLoad,
  isIdempotentCompletionSuccess,
  loadActiveWorkout,
  recommendedLoad,
  roundToLoadIncrement,
  saveActiveWorkout,
  storageLoad,
  type PersistedActiveWorkout,
} from "@/lib/training/workout-persistence";

const exercise: ActiveExercise = {
  id: "prescription-press",
  exerciseId: "exercise-press",
  exerciseName: "Chest Press",
  movementPattern: "Horizontal Press",
  primaryMuscles: ["Chest"],
  sets: 3,
  repMin: 8,
  repMax: 10,
  restSeconds: 120,
  loadIncrementKg: 2.5,
  targetRir: 2,
  progressionMethod: "double_progression",
  reasonForSelection: "A repeatable main press for progressive overload.",
  previousPerformance: { weightKg: 50, repetitions: 10, rir: 2, volumeKg: 1_500 },
  suggestedWeightKg: 52.5,
  setsLogged: [
    {
      id: "set-1",
      setNumber: 1,
      isWarmup: false,
      weightKg: 50,
      repetitions: 10,
      rir: 2,
      rpe: null,
      completed: true,
    },
    {
      id: "set-2",
      setNumber: 2,
      isWarmup: false,
      weightKg: 50,
      repetitions: 10,
      rir: 2,
      rpe: null,
      completed: true,
    },
    {
      id: "set-3",
      setNumber: 3,
      isWarmup: false,
      weightKg: 50,
      repetitions: 10,
      rir: 2,
      rpe: null,
      completed: true,
    },
  ],
};

function createSnapshot(): PersistedActiveWorkout {
  return {
    clientSessionId: "client-session",
    userId: "member-1",
    programmeId: "programme-1",
    blockId: "block-1",
    trainingWeekId: "week-1",
    trainingDayId: "day-1",
    workoutName: "Upper A",
    blockNumber: 1,
    weekNumber: 1,
    startedAt: "2026-08-22T10:00:00.000Z",
    currentExerciseIndex: 0,
    exercises: [exercise],
    note: "Felt strong.",
    timer: null,
    serverSessionId: null,
    updatedAt: "2026-08-22T10:00:00.000Z",
  };
}

function installStorage() {
  const values = new Map<string, string>();
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      localStorage: {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => values.set(key, value),
        removeItem: (key: string) => values.delete(key),
      },
    },
  });
}

describe("active workout persistence", () => {
  it("restores and clears an in-progress workout without changing its client identity", () => {
    installStorage();
    const snapshot = createSnapshot();
    saveActiveWorkout(snapshot);
    expect(loadActiveWorkout(snapshot.userId)).toMatchObject({
      clientSessionId: "client-session",
      note: "Felt strong.",
    });
    clearActiveWorkout(snapshot.userId);
    expect(loadActiveWorkout(snapshot.userId)).toBeNull();
  });

  it("treats a repeated completion response as safe only when the same session is complete", () => {
    expect(isIdempotentCompletionSuccess(true, "in_progress")).toBe(true);
    expect(isIdempotentCompletionSuccess(false, "completed")).toBe(true);
    expect(isIdempotentCompletionSuccess(false, "in_progress")).toBe(false);
  });
});

describe("workout calculations", () => {
  it("aggregates a completed workout from working sets only", () => {
    const warmup: TrainingSet = {
      id: "warmup",
      setNumber: 1,
      isWarmup: true,
      weightKg: 20,
      repetitions: 10,
      rir: 5,
      rpe: null,
      completed: true,
    };
    const summary = calculateWorkoutSummary(
      [{ ...exercise, setsLogged: [warmup, ...exercise.setsLogged] }],
      "2026-08-22T10:00:00.000Z",
      new Date("2026-08-22T11:05:00.000Z"),
    );
    expect(summary).toMatchObject({
      durationMinutes: 65,
      workingSets: 3,
      totalRepetitions: 30,
      totalVolumeKg: 1_500,
    });
  });

  it("uses a single source of truth for block adherence and RIR", () => {
    const stats = calculateBlockStatistics({
      plannedSessions: 12,
      completedSessions: 9,
      productiveWeeks: 4,
      currentWeek: 3,
      completedWorkoutVolumesKg: [1_000, 1_200],
      workingSets: exercise.setsLogged,
    });
    expect(stats).toMatchObject({
      adherencePercent: 75,
      productiveWeeksCompleted: 2,
      productiveWeeksRemaining: 2,
      totalVolumeKg: 2_200,
      averageRir: 2,
    });
  });

  it("derives history and the next comparable performance from completed set logs", () => {
    const records = [
      {
        sessionId: "session-1",
        sessionDate: "2026-08-15",
        blockNumber: 1,
        exerciseId: "exercise-press",
        exerciseName: "Chest Press",
        loadKg: 50,
        repetitions: 8,
        rir: 2,
        isWarmup: false,
        completed: true,
      },
      {
        sessionId: "session-2",
        sessionDate: "2026-08-20",
        blockNumber: 1,
        exerciseId: "exercise-press",
        exerciseName: "Chest Press",
        loadKg: 50,
        repetitions: 10,
        rir: 2,
        isWarmup: false,
        completed: true,
      },
    ];
    const history = buildExerciseHistory(records);
    expect(history[0]).toMatchObject({ bestWeightKg: 50, bestRepetitions: 10 });
    expect(history[0].sessions).toHaveLength(2);
    expect(previousPerformanceByExercise(records).get("exercise-press")).toMatchObject({
      weightKg: 50,
      repetitions: 10,
      volumeKg: 500,
    });
  });
});

describe("load and deload rules", () => {
  it("rounds recommendations to usable increments and preserves kg/lb conversion", () => {
    expect(roundToLoadIncrement(58.8, 2.5)).toBe(60);
    expect(recommendedLoad(50, 2.5, true)).toBe(52.5);
    expect(storageLoad(displayLoad(80, "imperial"), "imperial")).toBeCloseTo(80, 6);
  });

  it("creates a deliberate lower-volume, lower-load deload prescription", () => {
    const deload = deriveDeloadExercise(exercise, {
      setReductionPercent: 50,
      loadReductionPercent: 10,
      targetRir: 3.5,
      guidance: "Keep technique crisp and stay clear of failure.",
    });
    expect(deload).toMatchObject({ sets: 2, targetRir: 3.5, suggestedWeightKg: 45 });
  });
});

describe("progression signals", () => {
  it("recognises a rep PR without increasing load automatically", () => {
    const sets = [{ ...exercise.setsLogged[0], repetitions: 11 }];
    expect(getProgressionSignal(sets, exercise.previousPerformance)).toMatchObject({
      kind: "rep_pr",
      label: "Rep PR",
    });
  });
});
