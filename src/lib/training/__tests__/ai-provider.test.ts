import { describe, expect, it } from "vitest";
import { MockAIProvider } from "@/lib/training/ai-provider";
import { createMockProgrammeProposal } from "@/lib/training/mock-data";

describe("local Coach change interpreter", () => {
  it("turns a request for more exercises on day four into a concrete revision", async () => {
    const provider = new MockAIProvider();
    const revision = await provider.generateProgrammeRevision({
      programme: createMockProgrammeProposal(),
      request: "I feel like day 4 should have more exercises, it only has 4.",
    });

    const chestAndArms = revision.proposed.trainingDays[3];
    expect(revision.changes).toContainEqual({
      label: "Chest & Arms exercise count",
      current: "4 exercises",
      proposed: "6 exercises",
    });
    expect(chestAndArms.exercises.map((exercise) => exercise.exerciseName)).toEqual(
      expect.arrayContaining(["Cable Hammer Curl", "Rope Pressdown"]),
    );
    expect(revision.reason).toMatch(/added two focused arm accessories/i);
  });
});
