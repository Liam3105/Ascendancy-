import { programmeProposalSchema } from "@/lib/training/schemas";
import type {
  ExercisePrescription,
  PreviousPerformance,
  ProgrammeProposal,
  TrainingSet,
} from "@/lib/training/types";
import { recommendedLoad } from "@/lib/training/workout-persistence";

export interface ProgressionSignal {
  kind: "load_pr" | "rep_pr" | "volume_pr" | "matched" | "maintenance" | "decrease";
  label: string;
  description: string;
  tone: "positive" | "neutral";
}

export function validateProgrammeProposal(candidate: unknown): ProgrammeProposal {
  return programmeProposalSchema.parse(candidate);
}

export function applyProgrammeGuardrails(
  proposal: ProgrammeProposal,
): ProgrammeProposal {
  const parsed = validateProgrammeProposal(proposal);
  const excluded = new Set(
    parsed.preferences.excludedExercises.map((item) => item.toLowerCase()),
  );

  if (
    parsed.trainingDays.some((day) =>
      day.exercises.some((exercise) =>
        excluded.has(exercise.exerciseName.toLowerCase()),
      ),
    )
  ) {
    throw new Error("The proposal includes an exercise the member has excluded.");
  }

  return parsed;
}

export function getSuggestedLoad(
  exercise: ExercisePrescription,
  previous: PreviousPerformance | null,
) {
  if (!previous) return null;
  if (
    previous.repetitions >= exercise.repMax &&
    (previous.rir ?? exercise.targetRir) >= exercise.targetRir
  ) {
    return recommendedLoad(previous.weightKg, exercise.loadIncrementKg, true);
  }
  return previous.weightKg;
}

export function calculateExerciseVolume(sets: TrainingSet[]) {
  return sets.reduce(
    (total, set) =>
      total + (set.completed ? (set.weightKg ?? 0) * (set.repetitions ?? 0) : 0),
    0,
  );
}

export function getProgressionSignal(
  sets: TrainingSet[],
  previous: PreviousPerformance | null,
): ProgressionSignal {
  const completedSets = sets.filter((set) => set.completed && !set.isWarmup);
  if (!completedSets.length || !previous) {
    return {
      kind: "maintenance",
      label: "Build the baseline",
      description:
        "Complete the working sets and the next session will have a useful comparison.",
      tone: "neutral",
    };
  }
  const bestWeight = Math.max(...completedSets.map((set) => set.weightKg ?? 0));
  const bestRepsAtBestWeight = Math.max(
    ...completedSets
      .filter((set) => set.weightKg === bestWeight)
      .map((set) => set.repetitions ?? 0),
  );
  const volume = calculateExerciseVolume(completedSets);

  if (bestWeight > previous.weightKg) {
    return {
      kind: "load_pr",
      label: "Load PR",
      description: "You moved more weight than your last performance.",
      tone: "positive",
    };
  }
  if (bestWeight === previous.weightKg && bestRepsAtBestWeight > previous.repetitions) {
    return {
      kind: "rep_pr",
      label: "Rep PR",
      description: "More reps at the same load is meaningful progress.",
      tone: "positive",
    };
  }
  if (volume > previous.volumeKg * 1.02) {
    return {
      kind: "volume_pr",
      label: "Volume improved",
      description: `Total volume improved ${Math.round((volume / previous.volumeKg - 1) * 100)}%.`,
      tone: "positive",
    };
  }
  if (volume >= previous.volumeKg * 0.98) {
    return {
      kind: "matched",
      label: "Matched your previous session",
      description: "Consistency is still a productive result.",
      tone: "positive",
    };
  }
  return {
    kind: "decrease",
    label: "Good maintenance session",
    description: "A lighter day can support recovery and the work still counts.",
    tone: "neutral",
  };
}
