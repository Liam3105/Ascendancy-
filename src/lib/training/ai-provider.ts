import { applyProgrammeGuardrails } from "@/lib/training/engine";
import { createMockProgrammeProposal } from "@/lib/training/mock-data";
import type { CoachContext } from "@/lib/training/coach-context";
import type {
  CoachConversationState,
  CoachMessage,
  ExercisePrescription,
  ProgrammeChangeProposal,
  ProgrammeProposal,
} from "@/lib/training/types";

export interface CoachResponse {
  message: string;
  collected: CoachConversationState["collected"];
  proposal?: ProgrammeProposal;
}

export interface AIProvider {
  generateResponse(input: {
    message: string;
    conversation: CoachConversationState;
    context?: CoachContext;
  }): Promise<CoachResponse>;
  generateProgrammeProposal(
    preferences: CoachConversationState["collected"],
  ): Promise<ProgrammeProposal>;
  generateProgrammeRevision(input: {
    programme: ProgrammeProposal;
    request: string;
    context?: CoachContext;
  }): Promise<ProgrammeChangeProposal>;
  explainProgramme(programme: ProgrammeProposal): Promise<string>;
  analyseTrainingBlock(input: {
    programme: ProgrammeProposal;
    adherence: number;
  }): Promise<string>;
}

function extractPreferences(
  message: string,
  current: CoachConversationState["collected"],
) {
  const lower = message.toLowerCase();
  const next = { ...current };
  const days = lower.match(/(?:can train|train|have)\s+(\d)\s+days?/);
  if (days) next.daysPerWeek = Number(days[1]);
  if (/hour|60 min/.test(lower)) next.maximumSessionMinutes = 60;
  if (/45 min|three quarters/.test(lower)) next.maximumSessionMinutes = 45;
  if (/90 min|hour and a half/.test(lower)) next.maximumSessionMinutes = 90;
  if (/fat loss|lose fat|cut/.test(lower))
    next.primaryGoal = "Lose fat while building muscle";
  if (/build muscle|hypertrophy|muscle/.test(lower) && !next.primaryGoal)
    next.primaryGoal = "Build muscle";
  const priorities = [
    "chest",
    "arms",
    "biceps",
    "triceps",
    "back",
    "legs",
    "shoulders",
    "glutes",
  ]
    .filter((item) => lower.includes(item))
    .map((item) => item[0].toUpperCase() + item.slice(1));
  if (priorities.length) next.priorityMuscles = [...new Set(priorities)];
  if (/lunges?/.test(lower) && /(hate|avoid|no |don't like|do not like)/.test(lower)) {
    next.excludedExercises = [
      ...new Set([...(next.excludedExercises ?? []), "Lunges"]),
    ];
  }
  if (/machines?/.test(lower))
    next.equipment = [...new Set([...(next.equipment ?? []), "Machines"])];
  return next;
}

function asksForMoreExercises(message: string) {
  const mentionsExercises = /\b(exercises?|movements?|accessories|work)\b/.test(
    message,
  );
  const asksForMore = /\b(more|extra|additional|add|increase)\b/.test(message);
  const mentionsTooFew = /\bonly\s+\d+\b/.test(message);
  return mentionsExercises && (asksForMore || mentionsTooFew);
}

function requestedTrainingDayIndex(message: string, programme: ProgrammeProposal) {
  const numberedDay = message.match(/\b(?:day\s*)?(\d)\b/);
  if (numberedDay) {
    const index = Number(numberedDay[1]) - 1;
    if (index >= 0 && index < programme.trainingDays.length) return index;
  }
  if (/\bfourth\s+day\b/.test(message) && programme.trainingDays.length >= 4) return 3;
  if (/\bchest\s*(?:&|and)\s*arms\b/.test(message)) {
    return programme.trainingDays.findIndex((day) => /chest.*arms/i.test(day.name));
  }
  return -1;
}

function chestAndArmsAccessories(): ExercisePrescription[] {
  return [
    {
      id: "prescription-cable-hammer-curl",
      exerciseId: "exercise-cable-hammer-curl",
      exerciseName: "Cable Hammer Curl",
      movementPattern: "Elbow Flexion",
      primaryMuscles: ["Biceps", "Forearms"],
      sets: 2,
      repMin: 10,
      repMax: 15,
      restSeconds: 75,
      loadIncrementKg: 1,
      targetRir: 1.5,
      progressionMethod: "double_progression",
      reasonForSelection:
        "Adds a second curl pattern for arm volume without adding much setup time.",
    },
    {
      id: "prescription-rope-pressdown",
      exerciseId: "exercise-rope-pressdown",
      exerciseName: "Rope Pressdown",
      movementPattern: "Elbow Extension",
      primaryMuscles: ["Triceps"],
      sets: 2,
      repMin: 10,
      repMax: 15,
      restSeconds: 75,
      loadIncrementKg: 1,
      targetRir: 1.5,
      progressionMethod: "double_progression",
      reasonForSelection:
        "Adds triceps work with a simple cable setup after the main chest work.",
    },
  ];
}

function addRequestedExercises(
  programme: ProgrammeProposal,
  message: string,
  changes: ProgrammeChangeProposal["changes"],
) {
  if (!asksForMoreExercises(message)) return false;
  const dayIndex = requestedTrainingDayIndex(message, programme);
  if (dayIndex < 0) return false;

  const day = programme.trainingDays[dayIndex];
  const additions = chestAndArmsAccessories().filter(
    (candidate) =>
      !day.exercises.some(
        (exercise) => exercise.exerciseName === candidate.exerciseName,
      ),
  );
  const capacity = Math.max(0, 10 - day.exercises.length);
  const selected = additions.slice(0, Math.min(2, capacity));
  if (!selected.length) return false;

  programme.trainingDays[dayIndex] = {
    ...day,
    estimatedMinutes: Math.max(day.estimatedMinutes, 60),
    exercises: [...day.exercises, ...selected],
  };
  changes.push({
    label: `${day.name} exercise count`,
    current: `${day.exercises.length} exercises`,
    proposed: `${day.exercises.length + selected.length} exercises`,
  });
  return true;
}

export class MockAIProvider implements AIProvider {
  async generateResponse({
    message,
    conversation,
  }: {
    message: string;
    conversation: CoachConversationState;
    context?: CoachContext;
  }) {
    const collected = extractPreferences(message, conversation.collected);
    const hasDays = Boolean(collected.daysPerWeek);
    const hasDuration = Boolean(collected.maximumSessionMinutes);

    if (hasDays && !hasDuration) {
      return {
        collected,
        message:
          "That structure is workable. How long do you normally have for each gym session?",
      };
    }
    if (hasDays && hasDuration) {
      const proposal = await this.generateProgrammeProposal(collected);
      return {
        collected,
        proposal,
        message:
          "I have enough to shape a focused block. I’ve prepared a proposal that keeps the priorities clear and sessions within your available time.",
      };
    }
    return {
      collected,
      message:
        "Tell me your primary goal, how many days you can train, and anything you strongly prefer or want to avoid. I’ll only ask for what is still needed.",
    };
  }

  async generateProgrammeProposal(preferences: CoachConversationState["collected"]) {
    const proposal = createMockProgrammeProposal({
      ...preferences,
      daysPerWeek: preferences.daysPerWeek ?? 4,
      maximumSessionMinutes: preferences.maximumSessionMinutes ?? 60,
      priorityMuscles: preferences.priorityMuscles ?? ["Chest", "Arms"],
      experience: preferences.experience ?? "intermediate",
      preferredDays: preferences.preferredDays ?? [
        "Monday",
        "Tuesday",
        "Thursday",
        "Saturday",
      ],
      equipment: preferences.equipment ?? ["Machines", "Dumbbells", "Cables"],
      preferredExercises: preferences.preferredExercises ?? [],
      excludedExercises: preferences.excludedExercises ?? [],
      trainingStyle: preferences.trainingStyle ?? "Hypertrophy with clear progression",
      constraints: preferences.constraints ?? null,
    });
    return applyProgrammeGuardrails(proposal);
  }

  async generateProgrammeRevision({
    programme,
    request,
  }: {
    programme: ProgrammeProposal;
    request: string;
    context?: CoachContext;
  }) {
    const lower = request.toLowerCase();
    const next = structuredClone(programme);
    const changes: ProgrammeChangeProposal["changes"] = [];
    const addedExercises = addRequestedExercises(next, lower, changes);
    if (lower.includes("biceps")) {
      next.priorityMuscles = [...new Set([...next.priorityMuscles, "Biceps"])];
      next.trainingDays = next.trainingDays.map((day) =>
        day.name === "Chest & Arms"
          ? {
              ...day,
              focus: "Chest, biceps and triceps priority work",
              exercises: day.exercises.map((exercise) =>
                exercise.exerciseName === "Machine Preacher Curl"
                  ? { ...exercise, sets: 4 }
                  : exercise,
              ),
            }
          : day,
      );
      changes.push({
        label: "Biceps priority",
        current: "3 sets",
        proposed: "4 sets on Chest & Arms",
      });
    }
    if (/three days|3 days/.test(lower)) {
      next.daysPerWeek = 3;
      next.preferences.daysPerWeek = 3;
      next.trainingDays = next.trainingDays.slice(0, 3);
      changes.push({ label: "Weekly schedule", current: "4 days", proposed: "3 days" });
    }
    if (/shorter|45 min/.test(lower)) {
      next.estimatedSessionMinutes = 45;
      next.preferences.maximumSessionMinutes = 45;
      next.trainingDays = next.trainingDays.map((day) => ({
        ...day,
        estimatedMinutes: Math.min(day.estimatedMinutes, 45),
      }));
      changes.push({
        label: "Session length",
        current: `${programme.estimatedSessionMinutes} min`,
        proposed: "45 min",
      });
    }
    const proposed = applyProgrammeGuardrails(next);
    return {
      id: `revision-${Date.now()}`,
      summary: changes.length
        ? "A focused programme change is ready for your review."
        : "No structural change is needed yet.",
      reason: changes.length
        ? addedExercises
          ? "I added two focused arm accessories to the day you named. They use two working sets each, so the session stays close to your one-hour limit."
          : "The adjustment preserves the block structure while responding to your request."
        : "Consistency is likely to be more valuable than changing the plan after only a few sessions.",
      current: programme,
      proposed,
      changes,
    };
  }

  async explainProgramme(programme: ProgrammeProposal) {
    return `${programme.programmeName} uses ${programme.daysPerWeek} repeatable sessions to build quality volume for ${programme.priorityMuscles.join(" and ")}, then schedules a deliberate deload after ${programme.blockLengthWeeks} productive weeks.`;
  }

  async analyseTrainingBlock({
    adherence,
  }: {
    programme: ProgrammeProposal;
    adherence: number;
  }) {
    if (adherence >= 85)
      return "Adherence is strong. Preserve the exercises that are progressing and make only targeted adjustments next block.";
    return "There is useful training data here. Before changing the structure, identify whether availability, recovery, or exercise fit is limiting consistency.";
  }
}

export const localCoachProvider: AIProvider = new MockAIProvider();

export function createCoachMessage(
  role: CoachMessage["role"],
  content: string,
): CoachMessage {
  return {
    id: `${role}-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    role,
    content,
    createdAt: new Date().toISOString(),
  };
}
