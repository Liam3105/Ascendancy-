import { getSuggestedLoad } from "@/lib/training/engine";
import type {
  ActiveExercise,
  ExerciseHistory,
  ExercisePrescription,
  ProgrammePreferences,
  ProgrammeProposal,
  TrainingDashboardData,
  TrainingDayPlan,
} from "@/lib/training/types";

const defaultPreferences: ProgrammePreferences = {
  experience: "intermediate",
  daysPerWeek: 4,
  preferredDays: ["Monday", "Tuesday", "Thursday", "Saturday"],
  maximumSessionMinutes: 60,
  equipment: ["Machines", "Dumbbells", "Cables", "Barbells"],
  preferredExercises: ["Machine press", "Cable curl"],
  excludedExercises: ["Lunges"],
  priorityMuscles: ["Chest", "Arms"],
  trainingStyle: "Hypertrophy with clear progression",
  constraints: null,
};

function prescription(
  id: string,
  exerciseName: string,
  movementPattern: string,
  primaryMuscles: string[],
  sets: number,
  repMin: number,
  repMax: number,
  targetRir: number,
  reasonForSelection: string,
): ExercisePrescription {
  return {
    id,
    exerciseId: id.replace("prescription-", "exercise-"),
    exerciseName,
    movementPattern,
    primaryMuscles,
    sets,
    repMin,
    repMax,
    restSeconds:
      movementPattern.includes("Press") || movementPattern.includes("Squat") ? 120 : 90,
    loadIncrementKg: movementPattern.includes("Isolation") ? 1 : 2.5,
    targetRir,
    progressionMethod: "double_progression",
    reasonForSelection,
  };
}

export function createMockProgrammeProposal(
  source: Partial<ProgrammePreferences> & {
    primaryGoal?: string;
    secondaryGoals?: string[];
  } = {},
  generatedAt = new Date().toISOString(),
): ProgrammeProposal {
  const preferences = {
    ...defaultPreferences,
    ...source,
    preferredDays: source.preferredDays ?? defaultPreferences.preferredDays,
    equipment: source.equipment ?? defaultPreferences.equipment,
    preferredExercises:
      source.preferredExercises ?? defaultPreferences.preferredExercises,
    excludedExercises: source.excludedExercises ?? defaultPreferences.excludedExercises,
    priorityMuscles: source.priorityMuscles ?? defaultPreferences.priorityMuscles,
  };
  const upperA: TrainingDayPlan = {
    id: "day-upper-a",
    name: "Upper A",
    focus: "Chest, back and arms",
    estimatedMinutes: 60,
    exercises: [
      prescription(
        "prescription-machine-chest-press",
        "Machine Chest Press",
        "Horizontal Press",
        ["Chest", "Triceps"],
        3,
        6,
        10,
        2,
        "A stable press lets you progress chest volume with confidence.",
      ),
      prescription(
        "prescription-chest-supported-row",
        "Chest-Supported Row",
        "Horizontal Pull",
        ["Back", "Biceps"],
        3,
        8,
        12,
        2,
        "Balances pressing volume while keeping lower-back fatigue low.",
      ),
      prescription(
        "prescription-incline-dumbbell-press",
        "Incline Dumbbell Press",
        "Incline Press",
        ["Upper Chest", "Triceps"],
        3,
        8,
        12,
        2,
        "Adds upper-chest volume without duplicating the main press.",
      ),
      prescription(
        "prescription-cable-lateral-raise",
        "Cable Lateral Raise",
        "Shoulder Isolation",
        ["Shoulders"],
        3,
        12,
        16,
        2,
        "Provides high-quality side-delt work with a smooth resistance profile.",
      ),
      prescription(
        "prescription-cable-curl",
        "Cable Curl",
        "Elbow Flexion",
        ["Biceps"],
        3,
        10,
        15,
        1.5,
        "Direct biceps work supports your arm priority.",
      ),
    ],
  };
  const lower: TrainingDayPlan = {
    id: "day-lower",
    name: "Lower",
    focus: "Quads, hamstrings and glutes",
    estimatedMinutes: 55,
    exercises: [
      prescription(
        "prescription-leg-press",
        "Leg Press",
        "Knee Dominant",
        ["Quads", "Glutes"],
        3,
        8,
        12,
        2,
        "A stable lower-body compound that respects your lunge exclusion.",
      ),
      prescription(
        "prescription-romanian-deadlift",
        "Romanian Deadlift",
        "Hip Hinge",
        ["Hamstrings", "Glutes"],
        3,
        6,
        10,
        2,
        "Builds posterior-chain strength with a repeatable movement pattern.",
      ),
      prescription(
        "prescription-leg-curl",
        "Seated Leg Curl",
        "Knee Flexion",
        ["Hamstrings"],
        3,
        10,
        15,
        1.5,
        "Completes hamstring work with low systemic fatigue.",
      ),
      prescription(
        "prescription-leg-extension",
        "Leg Extension",
        "Knee Extension",
        ["Quads"],
        2,
        12,
        16,
        1.5,
        "Adds quad volume without lengthening the session excessively.",
      ),
    ],
  };
  const upperB: TrainingDayPlan = {
    id: "day-upper-b",
    name: "Upper B",
    focus: "Back, shoulders and arms",
    estimatedMinutes: 60,
    exercises: [
      prescription(
        "prescription-lat-pulldown",
        "Neutral-Grip Lat Pulldown",
        "Vertical Pull",
        ["Back", "Biceps"],
        3,
        8,
        12,
        2,
        "A controlled vertical pull for lats and biceps.",
      ),
      prescription(
        "prescription-machine-shoulder-press",
        "Machine Shoulder Press",
        "Vertical Press",
        ["Shoulders", "Triceps"],
        3,
        8,
        12,
        2,
        "Adds overhead pressing with simple load progression.",
      ),
      prescription(
        "prescription-rear-delt-fly",
        "Reverse Pec Deck",
        "Shoulder Isolation",
        ["Rear Delts"],
        3,
        12,
        16,
        1.5,
        "Balances upper-body pressing with direct rear-delt volume.",
      ),
      prescription(
        "prescription-triceps-pressdown",
        "Rope Pressdown",
        "Elbow Extension",
        ["Triceps"],
        3,
        10,
        15,
        1.5,
        "Direct triceps volume supports your arm focus.",
      ),
      prescription(
        "prescription-incline-curl",
        "Incline Dumbbell Curl",
        "Elbow Flexion",
        ["Biceps"],
        3,
        10,
        15,
        1.5,
        "A long-muscle-length biceps movement for a distinct stimulus.",
      ),
    ],
  };
  const chestArms: TrainingDayPlan = {
    id: "day-chest-arms",
    name: "Chest & Arms",
    focus: "Chest and arm priority work",
    estimatedMinutes: 55,
    exercises: [
      prescription(
        "prescription-incline-machine-press",
        "Incline Machine Press",
        "Incline Press",
        ["Upper Chest", "Triceps"],
        3,
        8,
        12,
        2,
        "A stable second chest exposure for your priority area.",
      ),
      prescription(
        "prescription-cable-fly",
        "Cable Fly",
        "Chest Isolation",
        ["Chest"],
        3,
        12,
        16,
        1.5,
        "Complements pressing with work in the shortened position.",
      ),
      prescription(
        "prescription-preacher-curl",
        "Machine Preacher Curl",
        "Elbow Flexion",
        ["Biceps"],
        3,
        10,
        15,
        1.5,
        "Adds biceps work without demanding additional setup.",
      ),
      prescription(
        "prescription-overhead-extension",
        "Cable Overhead Extension",
        "Elbow Extension",
        ["Triceps"],
        3,
        10,
        15,
        1.5,
        "Targets triceps in a lengthened position.",
      ),
    ],
  };
  const availableDays = [upperA, lower, upperB, chestArms];
  const trainingDays = availableDays.slice(0, preferences.daysPerWeek);
  const primaryGoal = source.primaryGoal ?? "Lose fat while building muscle";

  return {
    id: "proposal-transformation-v1",
    programmeName: `Ascendancy ${preferences.daysPerWeek}-Day Transformation`,
    primaryGoal,
    secondaryGoals: source.secondaryGoals ?? [
      "Build chest and arms",
      "Maintain lower-body strength",
    ],
    daysPerWeek: preferences.daysPerWeek,
    blockLengthWeeks: 9,
    deloadWeek: 10,
    estimatedSessionMinutes: preferences.maximumSessionMinutes,
    priorityMuscles: preferences.priorityMuscles,
    preferences,
    trainingDays,
    deloadStrategy: {
      setReductionPercent: 45,
      loadReductionPercent: 12,
      targetRir: 3.5,
      guidance:
        "Reduce working sets and load, keep technique crisp, and stay well clear of failure.",
    },
    rationale:
      "The programme keeps a full lower-body day while distributing three upper-body exposures across the week. Chest and arms receive extra direct work, and each exercise is selected for repeatable progression within an hour-long session.",
    generatedAt,
  };
}

function dateOffset(referenceDate: Date, days: number) {
  const date = new Date(referenceDate);
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

function createExerciseHistory(
  exercise: ExercisePrescription,
  referenceDate: Date,
): ExerciseHistory {
  const sessions = Array.from({ length: 6 }, (_, index) => {
    const bestWeightKg = 52.5 + index * 1.25;
    const bestRepetitions = index === 5 ? 10 : 8 + (index % 3);
    return {
      date: dateOffset(referenceDate, -(35 - index * 7)),
      bestWeightKg,
      bestRepetitions,
      volumeKg: Math.round(bestWeightKg * bestRepetitions * 3),
    };
  });
  const latest = sessions.at(-1)!;
  return {
    exerciseId: exercise.exerciseId,
    exerciseName: exercise.exerciseName,
    bestWeightKg: latest.bestWeightKg,
    bestRepetitions: latest.bestRepetitions,
    bestVolumeKg: Math.max(...sessions.map((item) => item.volumeKg)),
    recentVolumeKg: latest.volumeKg,
    programmeBlocks: ["Block 1"],
    sessions,
  };
}

export function createDemoTrainingDashboard(
  referenceDate: Date,
): TrainingDashboardData {
  const proposal = createMockProgrammeProposal({}, referenceDate.toISOString());
  const todayPlan = proposal.trainingDays[0];
  const history = todayPlan.exercises.map((exercise) =>
    createExerciseHistory(exercise, referenceDate),
  );
  const exercises: ActiveExercise[] = todayPlan.exercises.map(
    (exercise, exerciseIndex) => {
      const exerciseHistory = history[exerciseIndex];
      const latest = exerciseHistory.sessions.at(-1)!;
      const previousPerformance = {
        weightKg: latest.bestWeightKg,
        repetitions: latest.bestRepetitions,
        rir: 2,
        volumeKg: latest.volumeKg,
      };
      return {
        ...exercise,
        previousPerformance,
        suggestedWeightKg: getSuggestedLoad(exercise, previousPerformance),
        setsLogged: Array.from({ length: exercise.sets }, (_, setIndex) => ({
          id: `${exercise.id}-set-${setIndex + 1}`,
          setNumber: setIndex + 1,
          isWarmup: false,
          weightKg: getSuggestedLoad(exercise, previousPerformance),
          repetitions: exercise.repMin,
          rir: exercise.targetRir,
          rpe: null,
          completed: false,
        })),
      };
    },
  );

  return {
    programme: {
      id: "programme-transformation",
      name: proposal.programmeName,
      primaryGoal: proposal.primaryGoal,
      priorities: proposal.priorityMuscles,
      status: "active",
    },
    block: {
      id: "block-1",
      number: 1,
      productiveWeeks: proposal.blockLengthWeeks,
      currentWeek: 4,
      phase: "productive",
      startDate: dateOffset(referenceDate, -21),
      plannedEndDate: dateOffset(referenceDate, 42),
      deloadStrategy: proposal.deloadStrategy,
    },
    plannedSessionsThisWeek: proposal.daysPerWeek,
    completedSessionsThisWeek: 3,
    today: todayPlan,
    nextWorkout: proposal.trainingDays[1] ?? null,
    weekPlans: proposal.trainingDays,
    recentSessions: [
      {
        id: "session-3",
        date: dateOffset(referenceDate, -2),
        name: "Upper B",
        durationMinutes: 58,
        volumeKg: 11_840,
        completed: true,
      },
      {
        id: "session-2",
        date: dateOffset(referenceDate, -4),
        name: "Lower",
        durationMinutes: 54,
        volumeKg: 15_220,
        completed: true,
      },
      {
        id: "session-1",
        date: dateOffset(referenceDate, -6),
        name: "Upper A",
        durationMinutes: 61,
        volumeKg: 12_080,
        completed: true,
      },
    ],
    activeWorkout: {
      sessionId: "active-upper-a",
      trainingWeekId: "week-4",
      trainingDay: todayPlan,
      exercises,
      startedAt: referenceDate.toISOString(),
    },
    exerciseHistory: history,
    statistics: {
      plannedSessions: proposal.blockLengthWeeks * proposal.daysPerWeek,
      completedSessions: 9,
      adherencePercent: 75,
      productiveWeeksCompleted: 3,
      productiveWeeksRemaining: proposal.blockLengthWeeks - 3,
      totalVolumeKg: 39_140,
      averageRir: 2,
    },
    isDemo: true,
  };
}

export function isDevelopmentTrainingDemoEnabled() {
  return (
    process.env.NODE_ENV === "development" &&
    process.env.NEXT_PUBLIC_ENABLE_TRAINING_DEMO === "true"
  );
}
