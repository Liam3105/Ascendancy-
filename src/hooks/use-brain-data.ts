"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { buildUserContext, type BrainContextSource } from "@/lib/brain/context-service";
import {
  memoryCandidateSchema,
  type MemoryCandidate,
} from "@/lib/brain/memory-service";
import { isOwnedByUser } from "@/lib/brain/privacy-service";
import type {
  BrainGoal,
  BrainMemory,
  BrainMilestone,
  TimelineEvent,
  UserContext,
} from "@/lib/brain/types";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { TrainingDashboardData } from "@/lib/training/types";

interface BrainDataState {
  data: UserContext | null;
  error: Error | null;
  isLoading: boolean;
  reload: () => Promise<void>;
  saveMemory: (candidate: MemoryCandidate) => Promise<void>;
  updateMemory: (
    memoryId: string,
    changes: Pick<MemoryCandidate, "key" | "value">,
  ) => Promise<void>;
  confirmMemory: (memoryId: string) => Promise<void>;
  archiveMemory: (memoryId: string) => Promise<void>;
  deleteMemory: (memoryId: string) => Promise<void>;
}

type JsonObject = Record<string, unknown>;

function asObject(value: unknown): JsonObject {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as JsonObject)
    : {};
}

function mapBrainGoal(record: Record<string, unknown>): BrainGoal {
  return {
    id: String(record.id),
    userId: String(record.user_id),
    type: record.goal_type as BrainGoal["type"],
    title: String(record.title),
    description: (record.description as string | null) ?? null,
    targetValue: record.target_value === null ? null : Number(record.target_value),
    targetUnit: (record.target_unit as string | null) ?? null,
    targetDate: (record.target_date as string | null) ?? null,
    startDate: String(record.start_date),
    completedDate: (record.completed_date as string | null) ?? null,
    status: record.status as BrainGoal["status"],
    isPrimary: Boolean(record.is_primary),
    source: (record.source as string | null) ?? null,
  };
}

function mapLegacyGoal(record: Record<string, unknown>): BrainGoal {
  const goalType = String(record.goal_type);
  const title =
    goalType === "weight_gain"
      ? "Weight gain goal"
      : goalType === "maintenance"
        ? "Weight maintenance goal"
        : goalType === "performance"
          ? "Performance goal"
          : "Weight loss goal";
  return {
    id: String(record.id),
    userId: String(record.user_id),
    type: goalType === "performance" ? "performance" : "body_weight",
    title,
    description: null,
    targetValue:
      record.target_weight_kg === null ? null : Number(record.target_weight_kg),
    targetUnit: "kg",
    targetDate: (record.target_date as string | null) ?? null,
    startDate: String(record.created_at).slice(0, 10),
    completedDate: null,
    status: Boolean(record.is_active) ? "active" : "archived",
    isPrimary: Boolean(record.is_active),
    source: "legacy_goal",
  };
}

function mapMemory(record: Record<string, unknown>): BrainMemory {
  return {
    id: String(record.id),
    userId: String(record.user_id),
    category: record.category as BrainMemory["category"],
    key: String(record.key),
    value: asObject(record.value),
    source: record.source as BrainMemory["source"],
    confidence: record.confidence as BrainMemory["confidence"],
    importance: Number(record.importance),
    createdAt: String(record.created_at),
    updatedAt: String(record.updated_at),
    lastConfirmedAt: (record.last_confirmed_at as string | null) ?? null,
    expiresAt: (record.expires_at as string | null) ?? null,
    userEditable: Boolean(record.user_editable),
    archivedAt: (record.archived_at as string | null) ?? null,
  };
}

function mapTimelineEvent(record: Record<string, unknown>): TimelineEvent {
  return {
    id: String(record.id),
    userId: String(record.user_id),
    type: record.event_type as TimelineEvent["type"],
    occurredAt: String(record.occurred_at),
    title: String(record.title),
    description: (record.description as string | null) ?? null,
    associatedEntityId: (record.associated_entity_id as string | null) ?? null,
    metadata: asObject(record.metadata),
    significance: record.significance as TimelineEvent["significance"],
    mediaReference: (record.media_reference as string | null) ?? null,
    visibleToUser: Boolean(record.visible_to_user),
    dedupeKey: String(record.dedupe_key),
  };
}

function mapMilestone(record: Record<string, unknown>): BrainMilestone {
  return {
    id: String(record.id),
    userId: String(record.user_id),
    code: (record.code as string | null) ?? `legacy:${record.id}`,
    category: (record.category as BrainMilestone["category"]) ?? "progress",
    title: String(record.title),
    detail: (record.detail as string | null) ?? null,
    achievedAt: String(record.achieved_on),
    metadata: asObject(record.metadata),
  };
}

export function useBrainData(
  userId: string | undefined,
  training: TrainingDashboardData | null,
  referenceDate: Date,
): BrainDataState {
  const [data, setData] = useState<UserContext | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [isLoading, setIsLoading] = useState(Boolean(userId));

  const reload = useCallback(async () => {
    if (!userId || !isSupabaseConfigured()) {
      setData(null);
      setError(null);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    const supabase = createClient();
    const [
      profileResult,
      brainGoalsResult,
      legacyGoalsResult,
      weightsResult,
      nutritionResult,
      checkinsResult,
      memoriesResult,
      milestonesResult,
      timelineResult,
    ] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
      supabase.from("brain_goals").select("*").eq("user_id", userId),
      supabase.from("goals").select("*").eq("user_id", userId),
      supabase.from("weight_logs").select("*").eq("user_id", userId).order("logged_on"),
      supabase
        .from("nutrition_logs")
        .select("*")
        .eq("user_id", userId)
        .order("logged_at"),
      supabase
        .from("daily_checkins")
        .select("*")
        .eq("user_id", userId)
        .order("checked_in_on"),
      supabase
        .from("brain_memories")
        .select("*")
        .eq("user_id", userId)
        .is("archived_at", null)
        .order("updated_at", { ascending: false }),
      supabase
        .from("milestones")
        .select("*")
        .eq("user_id", userId)
        .order("achieved_on", { ascending: false }),
      supabase
        .from("member_timeline_events")
        .select("*")
        .eq("user_id", userId)
        .eq("visible_to_user", true)
        .order("occurred_at", { ascending: false }),
    ]);
    const queryError = [
      profileResult.error,
      brainGoalsResult.error,
      legacyGoalsResult.error,
      weightsResult.error,
      nutritionResult.error,
      checkinsResult.error,
      memoriesResult.error,
      milestonesResult.error,
      timelineResult.error,
    ].find(Boolean);
    if (queryError) {
      setData(null);
      setError(new Error(queryError.message));
      setIsLoading(false);
      return;
    }

    const profile = profileResult.data as Record<string, unknown> | null;
    const brainGoals = (brainGoalsResult.data ?? []).map((record) =>
      mapBrainGoal(record as Record<string, unknown>),
    );
    const source: BrainContextSource = {
      userId,
      profile: profile
        ? {
            displayName: (profile.display_name as string | null) ?? null,
            dateOfBirth: (profile.date_of_birth as string | null) ?? null,
            unitPreference:
              (profile.unit_preference as "metric" | "imperial") ?? "metric",
            activityLevel: (profile.activity_level as string | null) ?? null,
            onboardingCompleted: Boolean(profile.onboarding_completed),
          }
        : null,
      goals: brainGoals.length
        ? brainGoals
        : (legacyGoalsResult.data ?? []).map((record) =>
            mapLegacyGoal(record as Record<string, unknown>),
          ),
      weights: (weightsResult.data ?? []).map((record) => {
        const raw = record as Record<string, unknown>;
        return { loggedOn: String(raw.logged_on), weightKg: Number(raw.weight_kg) };
      }),
      nutrition: (nutritionResult.data ?? []).map((record) => {
        const raw = record as Record<string, unknown>;
        return {
          loggedAt: String(raw.logged_at),
          calories: raw.calories === null ? null : Number(raw.calories),
          proteinG: raw.protein_g === null ? null : Number(raw.protein_g),
        };
      }),
      checkins: (checkinsResult.data ?? []).map((record) => {
        const raw = record as Record<string, unknown>;
        return {
          checkedInOn: String(raw.checked_in_on),
          sleepHours: raw.sleep_hours === null ? null : Number(raw.sleep_hours),
          energyLevel: raw.energy_level === null ? null : Number(raw.energy_level),
        };
      }),
      memories: (memoriesResult.data ?? []).map((record) =>
        mapMemory(record as Record<string, unknown>),
      ),
      milestones: (milestonesResult.data ?? []).map((record) =>
        mapMilestone(record as Record<string, unknown>),
      ),
      timeline: (timelineResult.data ?? []).map((record) =>
        mapTimelineEvent(record as Record<string, unknown>),
      ),
      training,
    };
    setData(buildUserContext(source, referenceDate));
    setError(null);
    setIsLoading(false);
  }, [referenceDate, training, userId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const runMemoryMutation = useCallback(
    async (operation: () => PromiseLike<{ error: { message: string } | null }>) => {
      if (!userId || !isSupabaseConfigured()) {
        throw new Error("Connect Supabase before changing your saved context.");
      }
      const result = await operation();
      if (result.error) throw new Error(result.error.message);
      await reload();
    },
    [reload, userId],
  );

  const saveMemory = useCallback(
    async (candidate: MemoryCandidate) => {
      const valid = memoryCandidateSchema.parse(candidate);
      if (!userId || !isSupabaseConfigured()) {
        throw new Error("Connect Supabase before changing your saved context.");
      }

      const supabase = createClient();
      const { data: existing, error: existingError } = await supabase
        .from("brain_memories")
        .select("id")
        .eq("user_id", userId)
        .eq("category", valid.category)
        .eq("key", valid.key)
        .is("archived_at", null)
        .maybeSingle();
      if (existingError) throw new Error(existingError.message);

      const payload = {
        category: valid.category,
        key: valid.key,
        value: valid.value,
        source: valid.source,
        confidence: valid.confidence,
        importance: valid.importance,
        expires_at: valid.expiresAt ?? null,
        user_editable: valid.userEditable,
        last_confirmed_at:
          valid.source === "explicit_user_statement" || valid.source === "onboarding"
            ? new Date().toISOString()
            : null,
      };
      await runMemoryMutation(() =>
        existing
          ? supabase
              .from("brain_memories")
              .update(payload)
              .eq("id", (existing as { id: string }).id)
              .eq("user_id", userId)
          : supabase.from("brain_memories").insert({ user_id: userId, ...payload }),
      );
    },
    [runMemoryMutation, userId],
  );

  const confirmMemory = useCallback(
    async (memoryId: string) => {
      if (
        !data?.memories.some(
          (memory) => memory.id === memoryId && isOwnedByUser(memory, userId),
        )
      ) {
        throw new Error("That saved context is no longer available.");
      }
      await runMemoryMutation(() =>
        createClient()
          .from("brain_memories")
          .update({ last_confirmed_at: new Date().toISOString(), confidence: "high" })
          .eq("id", memoryId)
          .eq("user_id", userId!),
      );
    },
    [data?.memories, runMemoryMutation, userId],
  );

  const updateMemory = useCallback(
    async (memoryId: string, changes: Pick<MemoryCandidate, "key" | "value">) => {
      const existing = data?.memories.find(
        (memory) => memory.id === memoryId && isOwnedByUser(memory, userId),
      );
      if (!existing) throw new Error("That saved context is no longer available.");
      const valid = memoryCandidateSchema.parse({
        category: existing.category,
        key: changes.key,
        value: changes.value,
        source: existing.source,
        confidence: existing.confidence,
        importance: existing.importance,
        expiresAt: existing.expiresAt,
        userEditable: existing.userEditable,
      });
      await runMemoryMutation(() =>
        createClient()
          .from("brain_memories")
          .update({
            key: valid.key,
            value: valid.value,
            last_confirmed_at: new Date().toISOString(),
          })
          .eq("id", memoryId)
          .eq("user_id", userId!),
      );
    },
    [data?.memories, runMemoryMutation, userId],
  );

  const archiveMemory = useCallback(
    async (memoryId: string) => {
      if (
        !data?.memories.some(
          (memory) => memory.id === memoryId && isOwnedByUser(memory, userId),
        )
      ) {
        throw new Error("That saved context is no longer available.");
      }
      await runMemoryMutation(() =>
        createClient()
          .from("brain_memories")
          .update({ archived_at: new Date().toISOString() })
          .eq("id", memoryId)
          .eq("user_id", userId!),
      );
    },
    [data?.memories, runMemoryMutation, userId],
  );

  const deleteMemory = useCallback(
    async (memoryId: string) => {
      if (
        !data?.memories.some(
          (memory) => memory.id === memoryId && isOwnedByUser(memory, userId),
        )
      ) {
        throw new Error("That saved context is no longer available.");
      }
      await runMemoryMutation(() =>
        createClient()
          .from("brain_memories")
          .delete()
          .eq("id", memoryId)
          .eq("user_id", userId!),
      );
    },
    [data?.memories, runMemoryMutation, userId],
  );

  return useMemo(
    () => ({
      data,
      error,
      isLoading,
      reload,
      saveMemory,
      updateMemory,
      confirmMemory,
      archiveMemory,
      deleteMemory,
    }),
    [
      archiveMemory,
      confirmMemory,
      data,
      deleteMemory,
      error,
      isLoading,
      reload,
      saveMemory,
      updateMemory,
    ],
  );
}
