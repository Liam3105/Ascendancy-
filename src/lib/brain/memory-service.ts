import { z } from "zod";
import type {
  BrainMemory,
  BrainMemoryCategory,
  BrainMemorySource,
  MemoryConfidence,
} from "@/lib/brain/types";

const memoryValueSchema = z.record(z.string(), z.unknown());

export const memoryCandidateSchema = z.object({
  category: z.enum([
    "training_preference",
    "exercise_preference",
    "exercise_dislike",
    "schedule",
    "equipment",
    "coaching_preference",
    "goal_context",
    "nutrition_preference",
    "lifestyle_context",
    "recovery_context",
    "milestone_context",
    "other",
  ]),
  key: z.string().trim().min(2).max(120),
  value: memoryValueSchema,
  source: z.enum([
    "onboarding",
    "explicit_user_statement",
    "programme_feedback",
    "exercise_swap",
    "block_review",
    "coach_conversation",
    "system_observation",
  ]),
  confidence: z.enum(["low", "medium", "high"]),
  importance: z.number().int().min(1).max(5),
  expiresAt: z.string().datetime().nullable().optional(),
  userEditable: z.boolean().default(true),
});

export type MemoryCandidate = z.infer<typeof memoryCandidateSchema>;

export function requiresMemoryConfirmation(candidate: MemoryCandidate) {
  return (
    candidate.source === "system_observation" ||
    candidate.confidence === "low" ||
    candidate.confidence === "medium"
  );
}

export function isMemoryActive(memory: BrainMemory, at = new Date()) {
  return (
    memory.archivedAt === null &&
    (memory.expiresAt === null || new Date(memory.expiresAt).getTime() > at.getTime())
  );
}

export function selectRelevantMemories(
  memories: BrainMemory[],
  categories?: BrainMemoryCategory[],
) {
  return memories
    .filter((memory) => isMemoryActive(memory))
    .filter((memory) => !categories || categories.includes(memory.category))
    .sort((left, right) => {
      const confidenceWeight: Record<MemoryConfidence, number> = {
        low: 1,
        medium: 2,
        high: 3,
      };
      return (
        right.importance - left.importance ||
        confidenceWeight[right.confidence] - confidenceWeight[left.confidence] ||
        new Date(right.updatedAt).getTime() - new Date(left.updatedAt).getTime()
      );
    });
}

export function buildMemoryCandidate(input: {
  category: BrainMemoryCategory;
  key: string;
  value: Record<string, unknown>;
  source: BrainMemorySource;
  explicit: boolean;
  importance?: number;
}): MemoryCandidate {
  return memoryCandidateSchema.parse({
    ...input,
    confidence: input.explicit ? "high" : "medium",
    importance: input.importance ?? 3,
    userEditable: true,
  });
}
