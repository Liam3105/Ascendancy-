import { buildMemoryCandidate, type MemoryCandidate } from "@/lib/brain/memory-service";

function cleanSubject(value: string) {
  return value
    .replace(/[.!?,;:]+$/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);
}

function memoryKey(prefix: string, subject: string) {
  return `${prefix}:${subject.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
}

/**
 * Captures only clear, first-person preferences from a Coach message. This is
 * deliberately deterministic: ambiguous comments remain in the conversation
 * but are never silently promoted to a lasting member memory.
 */
export function extractExplicitMemoryCandidates(message: string): MemoryCandidate[] {
  const statement = message.trim();
  if (!statement) return [];

  const candidates: MemoryCandidate[] = [];
  const dislike = statement.match(
    /\b(?:i\s+)?(?:dislike|hate|avoid|don['’]t\s+(?:like|enjoy))\s+([^.!?,;:]{2,100})/i,
  );
  if (dislike?.[1]) {
    const exercise = cleanSubject(dislike[1]);
    if (exercise.length >= 2) {
      candidates.push(
        buildMemoryCandidate({
          category: "exercise_dislike",
          key: memoryKey("avoid", exercise),
          value: { exercise, preference: "avoid", statement },
          source: "explicit_user_statement",
          explicit: true,
          importance: 4,
        }),
      );
    }
  }

  const preference = statement.match(
    /\b(?:i\s+)?(?:love|prefer|really\s+enjoy)\s+(?:training\s+)?([^.!?,;:]{2,100})/i,
  );
  if (preference?.[1]) {
    const exercise = cleanSubject(preference[1]);
    if (exercise.length >= 2) {
      candidates.push(
        buildMemoryCandidate({
          category: "exercise_preference",
          key: memoryKey("prefer", exercise),
          value: { exercise, preference: "prefer", statement },
          source: "explicit_user_statement",
          explicit: true,
          importance: 3,
        }),
      );
    }
  }

  const schedule = statement.match(
    /\b(?:can|want(?:\s+to)?|would\s+like\s+to|prefer\s+to)\s+train\s+(\d)\s+(?:days?|times?)\s+(?:a|per)\s+week(?:\s+(?:for|at)\s+([^.!?,;:]+))?/i,
  );
  if (schedule?.[1]) {
    const daysPerWeek = Number(schedule[1]);
    if (daysPerWeek >= 1 && daysPerWeek <= 7) {
      const sessionDetail = cleanSubject(schedule[2] ?? "");
      candidates.push(
        buildMemoryCandidate({
          category: "schedule",
          key: "training-schedule",
          value: {
            daysPerWeek,
            ...(sessionDetail ? { sessionDetail } : {}),
            statement,
          },
          source: "explicit_user_statement",
          explicit: true,
          importance: 4,
        }),
      );
    }
  }

  return candidates.filter(
    (candidate, index, all) =>
      all.findIndex(
        (other) => other.category === candidate.category && other.key === candidate.key,
      ) === index,
  );
}
