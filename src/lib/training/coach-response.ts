import { z } from "zod";
import {
  applyProgrammeGuardrails,
  validateProgrammeProposal,
} from "@/lib/training/engine";
import type { ProgrammeChangeProposal, ProgrammeProposal } from "@/lib/training/types";

const coachResponseSchema = z
  .object({
    message: z.string().trim().min(1).max(2_000),
    proposal: z.unknown().nullable(),
  })
  .strict();

export interface CoachModelResponse {
  message: string;
  proposal: ProgrammeProposal | null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function clampInteger(value: unknown, minimum: number, maximum: number) {
  if (typeof value !== "number" || !Number.isFinite(value)) return value;
  return Math.min(maximum, Math.max(minimum, Math.round(value)));
}

function normaliseLoadIncrement(value: unknown) {
  if (typeof value !== "number" || !Number.isFinite(value)) return value;

  const supportedIncrements = [0.5, 1, 1.25, 2, 2.5, 5];
  return supportedIncrements.reduce((closest, candidate) =>
    Math.abs(candidate - value) < Math.abs(closest - value) ? candidate : closest,
  );
}

function normaliseExercisePrescription(value: unknown) {
  if (!isRecord(value)) return value;

  const repMin = clampInteger(value.repMin, 1, 30);
  const repMax = clampInteger(value.repMax, 1, 30);
  const normalisedRepMax =
    typeof repMin === "number" && typeof repMax === "number"
      ? Math.max(repMin, repMax)
      : repMax;

  return {
    ...value,
    sets: clampInteger(value.sets, 1, 8),
    repMin,
    repMax: normalisedRepMax,
    restSeconds: clampInteger(value.restSeconds, 30, 300),
    loadIncrementKg: normaliseLoadIncrement(value.loadIncrementKg),
    targetRir:
      typeof value.targetRir === "number" && Number.isFinite(value.targetRir)
        ? Math.min(5, Math.max(0, value.targetRir))
        : value.targetRir,
  };
}

function normaliseModelProposal(value: unknown) {
  if (!isRecord(value) || !Array.isArray(value.trainingDays)) return value;

  return {
    ...value,
    trainingDays: value.trainingDays.map((day) => {
      if (!isRecord(day) || !Array.isArray(day.exercises)) return day;
      return {
        ...day,
        exercises: day.exercises.map(normaliseExercisePrescription),
      };
    }),
  };
}

function parseJsonResponse(value: unknown) {
  if (typeof value !== "string") return value;
  const unwrapped = value
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  return JSON.parse(unwrapped) as unknown;
}

/**
 * Treat model output as untrusted input. A proposal is only returned after the
 * same Zod schema and deterministic guardrails used by the local Coach pass.
 */
export function parseCoachModelResponse(value: unknown): CoachModelResponse {
  const parsed = coachResponseSchema.parse(parseJsonResponse(value));
  return {
    message: parsed.message,
    proposal:
      parsed.proposal === null
        ? null
        : applyProgrammeGuardrails(
            validateProgrammeProposal(normaliseModelProposal(parsed.proposal)),
          ),
  };
}

function displayExerciseCount(count: number) {
  return `${count} ${count === 1 ? "exercise" : "exercises"}`;
}

/** Create a compact, reviewable diff before a model-suggested revision is applied. */
export function createProgrammeChangeProposal(
  current: ProgrammeProposal,
  proposed: ProgrammeProposal,
  reason: string,
): ProgrammeChangeProposal {
  const changes: ProgrammeChangeProposal["changes"] = [];

  if (current.daysPerWeek !== proposed.daysPerWeek) {
    changes.push({
      label: "Weekly schedule",
      current: `${current.daysPerWeek} days`,
      proposed: `${proposed.daysPerWeek} days`,
    });
  }

  if (current.estimatedSessionMinutes !== proposed.estimatedSessionMinutes) {
    changes.push({
      label: "Session length",
      current: `${current.estimatedSessionMinutes} min`,
      proposed: `${proposed.estimatedSessionMinutes} min`,
    });
  }

  proposed.trainingDays.forEach((proposedDay) => {
    const currentDay = current.trainingDays.find((day) => day.id === proposedDay.id);
    if (!currentDay) {
      changes.push({
        label: "Training day",
        current: "Not scheduled",
        proposed: proposedDay.name,
      });
      return;
    }

    if (currentDay.exercises.length !== proposedDay.exercises.length) {
      changes.push({
        label: `${proposedDay.name} exercise count`,
        current: displayExerciseCount(currentDay.exercises.length),
        proposed: displayExerciseCount(proposedDay.exercises.length),
      });
    }
  });

  if (
    current.priorityMuscles.join("|") !== proposed.priorityMuscles.join("|") &&
    changes.length < 6
  ) {
    changes.push({
      label: "Priority muscles",
      current: current.priorityMuscles.join(", "),
      proposed: proposed.priorityMuscles.join(", "),
    });
  }

  return {
    id: `revision-${crypto.randomUUID()}`,
    summary: changes.length
      ? "A personalised programme change is ready for review."
      : "The Coach recommends keeping the programme structure unchanged.",
    reason,
    current,
    proposed,
    changes: changes.slice(0, 6),
  };
}
