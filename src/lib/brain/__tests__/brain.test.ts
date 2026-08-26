import { describe, expect, it } from "vitest";
import {
  buildUserContext,
  calculateAge,
  selectCoachContext,
} from "@/lib/brain/context-service";
import { createGoalTransition, splitGoals } from "@/lib/brain/goal-service";
import { createBrainInsights } from "@/lib/brain/insight-service";
import {
  buildMemoryCandidate,
  requiresMemoryConfirmation,
  selectRelevantMemories,
} from "@/lib/brain/memory-service";
import {
  detectMilestoneCodes,
  unseenMilestoneCodes,
} from "@/lib/brain/milestone-service";
import { isOwnedByUser } from "@/lib/brain/privacy-service";
import { createRecommendations } from "@/lib/brain/recommendation-service";
import {
  buildLongTermSummary,
  buildWeeklySnapshot,
} from "@/lib/brain/snapshot-service";
import { mergeTimelineEvents, timelineDedupeKey } from "@/lib/brain/timeline-service";
import type { BrainContextSource } from "@/lib/brain/context-service";
import type { BrainGoal, BrainMemory, TimelineEvent } from "@/lib/brain/types";

const referenceDate = new Date("2026-08-23T12:00:00.000Z");

const primaryGoal: BrainGoal = {
  id: "goal-1",
  userId: "member-1",
  type: "body_weight",
  title: "Reach 90 kg",
  description: null,
  targetValue: 90,
  targetUnit: "kg",
  targetDate: "2026-12-31",
  startDate: "2026-07-01",
  completedDate: null,
  status: "active",
  isPrimary: true,
  source: "onboarding",
};

const exerciseMemory: BrainMemory = {
  id: "memory-1",
  userId: "member-1",
  category: "exercise_dislike",
  key: "avoid-lunges",
  value: { note: "Avoid lunges because they irritate my knee." },
  source: "explicit_user_statement",
  confidence: "high",
  importance: 5,
  createdAt: "2026-08-01T12:00:00.000Z",
  updatedAt: "2026-08-20T12:00:00.000Z",
  lastConfirmedAt: "2026-08-20T12:00:00.000Z",
  expiresAt: null,
  userEditable: true,
  archivedAt: null,
};

function createSource(overrides: Partial<BrainContextSource> = {}): BrainContextSource {
  return {
    userId: "member-1",
    profile: {
      displayName: "Liam Jones",
      dateOfBirth: "1990-08-22",
      unitPreference: "metric",
      activityLevel: "moderately_active",
      onboardingCompleted: true,
    },
    goals: [primaryGoal],
    weights: [
      { loggedOn: "2026-08-11", weightKg: 100.5 },
      { loggedOn: "2026-08-17", weightKg: 99.9 },
      { loggedOn: "2026-08-18", weightKg: 99.7 },
      { loggedOn: "2026-08-19", weightKg: 99.6 },
      { loggedOn: "2026-08-20", weightKg: 99.5 },
      { loggedOn: "2026-08-21", weightKg: 99.4 },
      { loggedOn: "2026-08-22", weightKg: 99.3 },
    ],
    nutrition: [
      { loggedAt: "2026-08-21T12:00:00.000Z", calories: 2200, proteinG: 150 },
      { loggedAt: "2026-08-22T12:00:00.000Z", calories: 2100, proteinG: 160 },
    ],
    checkins: [
      { checkedInOn: "2026-08-18", sleepHours: 7.5, energyLevel: 4 },
      { checkedInOn: "2026-08-22", sleepHours: 7, energyLevel: 4 },
    ],
    memories: [exerciseMemory],
    milestones: [],
    timeline: [],
    training: {
      programme: {
        id: "programme-1",
        name: "Strength base",
        primaryGoal: "Build strength",
        priorities: ["Chest"],
        status: "active",
      },
      block: {
        id: "block-1",
        number: 1,
        productiveWeeks: 4,
        currentWeek: 2,
        phase: "productive",
        startDate: "2026-08-10",
        plannedEndDate: "2026-09-13",
        deloadStrategy: {
          setReductionPercent: 50,
          loadReductionPercent: 10,
          targetRir: 3,
          guidance: "Reduce fatigue.",
        },
      },
      plannedSessionsThisWeek: 3,
      completedSessionsThisWeek: 1,
      today: null,
      nextWorkout: null,
      weekPlans: [],
      recentSessions: [],
      activeWorkout: null,
      exerciseHistory: [],
      statistics: {
        plannedSessions: 12,
        completedSessions: 8,
        adherencePercent: 67,
        productiveWeeksCompleted: 2,
        productiveWeeksRemaining: 2,
        totalVolumeKg: 12000,
        averageRir: 2,
      },
      isDemo: false,
    },
    ...overrides,
  };
}

describe("Ascendancy Brain context", () => {
  it("aggregates profile, seven-day trends, and training without duplicating raw records", () => {
    const context = buildUserContext(createSource(), referenceDate);
    expect(context.firstName).toBe("Liam");
    expect(context.age).toBe(36);
    expect(context.weight).toMatchObject({
      currentWeightKg: 99.3,
      weeklyChangeKg: expect.any(Number),
    });
    expect(context.training).toMatchObject({
      programmeName: "Strength base",
      completedSessions: 8,
    });
  });

  it("selects only task-relevant memory for an exercise swap", () => {
    const nutritionMemory: BrainMemory = {
      ...exerciseMemory,
      id: "memory-2",
      category: "nutrition_preference",
      key: "breakfast",
      value: { note: "Prefers a quick breakfast." },
    };
    const context = buildUserContext(
      createSource({ memories: [exerciseMemory, nutritionMemory] }),
      referenceDate,
    );
    const coach = selectCoachContext(context, "exercise_swap");
    expect(coach.memories).toHaveLength(1);
    expect(coach.memories[0]?.key).toBe("avoid-lunges");
  });

  it("calculates a sensible age and rejects future dates", () => {
    expect(calculateAge("1990-08-22", referenceDate)).toBe(36);
    expect(calculateAge("2030-01-01", referenceDate)).toBeNull();
  });
});

describe("memories and goal history", () => {
  it("marks inferred memories for confirmation while retaining explicit member statements", () => {
    const explicit = buildMemoryCandidate({
      category: "schedule",
      key: "before-work",
      value: { note: "Trains before work." },
      source: "explicit_user_statement",
      explicit: true,
    });
    const inferred = buildMemoryCandidate({
      category: "schedule",
      key: "weekday-morning",
      value: { pattern: "morning" },
      source: "system_observation",
      explicit: false,
    });
    expect(requiresMemoryConfirmation(explicit)).toBe(false);
    expect(requiresMemoryConfirmation(inferred)).toBe(true);
    expect(
      selectRelevantMemories([
        { ...exerciseMemory, archivedAt: "2026-08-21T12:00:00.000Z" },
        exerciseMemory,
      ]),
    ).toHaveLength(1);
  });

  it("archives the relevant active goal before creating the next one", () => {
    const transition = createGoalTransition({
      currentGoals: [primaryGoal],
      nextGoal: {
        userId: primaryGoal.userId,
        type: primaryGoal.type,
        title: "Reach 85 kg",
        description: primaryGoal.description,
        targetValue: 85,
        targetUnit: primaryGoal.targetUnit,
        targetDate: primaryGoal.targetDate,
        startDate: primaryGoal.startDate,
        isPrimary: primaryGoal.isPrimary,
        source: primaryGoal.source,
      },
    });
    expect(transition.archivedGoalIds).toEqual(["goal-1"]);
    expect(transition.nextGoal).toMatchObject({
      title: "Reach 85 kg",
      status: "active",
    });
    expect(splitGoals([{ ...primaryGoal, status: "archived" }]).history).toHaveLength(
      1,
    );
  });
});

describe("timeline and milestones", () => {
  it("deduplicates timeline events by member event and date", () => {
    const key = timelineDedupeKey({
      type: "first_workout",
      occurredAt: "2026-08-23T08:00:00.000Z",
    });
    const event: TimelineEvent = {
      id: "event-1",
      userId: "member-1",
      type: "first_workout",
      occurredAt: "2026-08-23T08:00:00.000Z",
      title: "First training session completed",
      description: null,
      associatedEntityId: null,
      metadata: {},
      significance: "high",
      mediaReference: null,
      visibleToUser: true,
      dedupeKey: key,
    };
    expect(
      mergeTimelineEvents([
        event,
        { ...event, id: "event-2", occurredAt: "2026-08-23T09:00:00.000Z" },
      ]),
    ).toEqual([expect.objectContaining({ id: "event-2" })]);
  });

  it("detects and suppresses milestones already earned", () => {
    const input = {
      currentWeightKg: 95,
      startingWeightKg: 100,
      completedWorkouts: 10,
      completedPlannedWorkouts: 10,
      hasPersonalRecord: true,
    };
    expect(detectMilestoneCodes(input)).toEqual(
      expect.arrayContaining(["weight-loss-5lb", "workouts-10", "first-pr"]),
    );
    expect(
      unseenMilestoneCodes(input, [
        {
          id: "m-1",
          userId: "member-1",
          code: "workouts-10",
          category: "training",
          title: "10 workouts",
          detail: null,
          achievedAt: "2026-08-22",
          metadata: {},
        },
      ]),
    ).not.toContain("workouts-10");
  });
});

describe("recommendations, insights, and summaries", () => {
  it("prioritises a scheduled workout and explains the recommendation", () => {
    const recommendations = createRecommendations(
      buildUserContext(createSource(), referenceDate),
      referenceDate,
    );
    expect(recommendations[0]).toMatchObject({
      type: "complete_workout",
      priority: "high",
    });
    expect(recommendations[0]?.reason).toContain("planned session");
  });

  it("creates evidence-linked insights without judgement", () => {
    const insights = createBrainInsights(
      buildUserContext(createSource(), referenceDate),
    );
    expect(insights).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          category: "weight",
          supportingReferences: ["weight_logs"],
        }),
      ]),
    );
  });

  it("builds compact weekly and longer-term snapshots", () => {
    const source = {
      weights: [
        { date: "2026-08-17", weightKg: 100 },
        { date: "2026-08-23", weightKg: 99.5 },
      ],
      workouts: [
        { date: "2026-08-20", completed: true, volumeKg: 2500, personalRecords: 1 },
      ],
      nutrition: [{ date: "2026-08-20", calories: 2200, proteinG: 160 }],
      checkins: [{ date: "2026-08-20", sleepHours: 7.5 }],
      photos: [{ id: "photo-1", capturedOn: "2026-08-21", type: "front" }],
    };
    const weekly = buildWeeklySnapshot({
      source,
      weekStart: "2026-08-17",
      weekEnd: "2026-08-23",
      recommendations: [],
    });
    expect(weekly).toMatchObject({
      completedWorkouts: 1,
      weightTrendKg: -0.5,
      personalRecords: 1,
    });
    expect(
      buildLongTermSummary({
        period: "four_weeks",
        source,
        startDate: "2026-08-01",
        endDate: "2026-08-23",
      }),
    ).toMatchObject({ completedWorkouts: 1, weightChangeKg: -0.5 });
  });
});

describe("privacy boundary", () => {
  it("accepts only the current member’s records before mutation hooks send them", () => {
    expect(isOwnedByUser({ userId: "member-1" }, "member-1")).toBe(true);
    expect(isOwnedByUser({ user_id: "member-2" }, "member-1")).toBe(false);
  });
});
