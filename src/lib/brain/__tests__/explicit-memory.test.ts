import { describe, expect, it } from "vitest";
import { extractExplicitMemoryCandidates } from "@/lib/brain/explicit-memory";

describe("extractExplicitMemoryCandidates", () => {
  it("saves an explicit exercise dislike as a high-confidence preference", () => {
    expect(extractExplicitMemoryCandidates("I dislike lunges.")).toEqual([
      expect.objectContaining({
        category: "exercise_dislike",
        key: "avoid:lunges",
        source: "explicit_user_statement",
        confidence: "high",
        value: expect.objectContaining({ exercise: "lunges", preference: "avoid" }),
      }),
    ]);
  });

  it("captures clear availability without treating an ambiguous note as memory", () => {
    const candidates = extractExplicitMemoryCandidates(
      "I would like to train 3 days a week for 90 minutes.",
    );
    expect(candidates).toContainEqual(
      expect.objectContaining({
        category: "schedule",
        key: "training-schedule",
        value: expect.objectContaining({ daysPerWeek: 3 }),
      }),
    );
    expect(extractExplicitMemoryCandidates("Today felt hard.")).toEqual([]);
  });
});
