import { describe, expect, it } from "vitest";
import {
  createProgrammeChangeProposal,
  parseCoachModelResponse,
} from "@/lib/training/coach-response";
import { createMockProgrammeProposal } from "@/lib/training/mock-data";

describe("real Coach response boundary", () => {
  it("accepts a valid structured programme only after guardrails pass", () => {
    const proposal = createMockProgrammeProposal();
    const response = parseCoachModelResponse({
      message: "Here is a four-day block built around your one-hour sessions.",
      proposal,
    });

    expect(response.message).toMatch(/four-day block/i);
    expect(response.proposal?.programmeName).toBe(proposal.programmeName);
  });

  it("rejects a model proposal that violates the programme contract", () => {
    const invalid = createMockProgrammeProposal();
    invalid.trainingDays[0].exercises = invalid.trainingDays[0].exercises.slice(0, 2);

    expect(() =>
      parseCoachModelResponse({ message: "Try this.", proposal: invalid }),
    ).toThrow();
  });

  it("normalises minor model prescription values before applying guardrails", () => {
    const proposal = createMockProgrammeProposal();
    proposal.trainingDays[0].exercises[0].repMin = 30;
    proposal.trainingDays[0].exercises[0].repMax = 35;

    const response = parseCoachModelResponse({
      message: "I have kept the higher-rep accessory work within the programme limits.",
      proposal,
    });

    expect(response.proposal?.trainingDays[0].exercises[0]).toMatchObject({
      repMin: 30,
      repMax: 30,
    });
  });

  it("turns an AI revision into a member-reviewable change summary", () => {
    const current = createMockProgrammeProposal();
    const proposed = structuredClone(current);
    proposed.trainingDays[3].exercises.push({
      ...proposed.trainingDays[3].exercises[0],
      id: "prescription-extra-curl",
      exerciseId: "exercise-extra-curl",
      exerciseName: "Bayesian Cable Curl",
    });

    const change = createProgrammeChangeProposal(
      current,
      proposed,
      "I added one curl movement to Day 4 while keeping the rest of the plan intact.",
    );

    expect(change.changes).toContainEqual({
      label: "Chest & Arms exercise count",
      current: "4 exercises",
      proposed: "5 exercises",
    });
  });
});
