"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { ActiveExercise, TrainingSet } from "@/lib/training/types";
import {
  clearActiveWorkout,
  createClientSessionId,
  type PersistedActiveWorkout,
  isIdempotentCompletionSuccess,
  loadActiveWorkout,
  saveActiveWorkout,
  type WorkoutTimerState,
} from "@/lib/training/workout-persistence";

interface StartWorkoutInput {
  userId: string;
  programmeId: string;
  blockId: string;
  trainingWeekId: string | null;
  trainingDayId: string;
  workoutName: string;
  blockNumber: number;
  weekNumber: number;
  exercises: ActiveExercise[];
  sessionId?: string;
}

interface ActiveWorkoutState {
  workout: PersistedActiveWorkout | null;
  isRestoring: boolean;
  syncError: string | null;
  startWorkout: (input: StartWorkoutInput) => PersistedActiveWorkout;
  updateWorkout: (
    updater: (current: PersistedActiveWorkout) => PersistedActiveWorkout,
  ) => void;
  updateSet: (exerciseId: string, setId: string, patch: Partial<TrainingSet>) => void;
  setCurrentExerciseIndex: (index: number) => void;
  setTimer: (timer: WorkoutTimerState | null) => void;
  setNote: (note: string) => void;
  syncNow: () => Promise<PersistedActiveWorkout | null>;
  completeWorkout: (summary: Record<string, number>) => Promise<void>;
  discardWorkout: () => void;
}

function sessionPayload(workout: PersistedActiveWorkout) {
  return {
    user_id: workout.userId,
    programme_id: workout.programmeId,
    block_id: workout.blockId,
    training_week_id: workout.trainingWeekId,
    training_day_id: workout.trainingDayId,
    client_session_id: workout.clientSessionId,
    status: "in_progress",
    started_at: workout.startedAt,
    active_snapshot: workout,
  };
}

async function transitionCompletedDeloadToReview(workout: PersistedActiveWorkout) {
  if (!workout.trainingWeekId || !isSupabaseConfigured()) return;
  const supabase = createClient();
  const { data: week, error: weekError } = await supabase
    .from("training_weeks")
    .select("phase")
    .eq("id", workout.trainingWeekId)
    .eq("user_id", workout.userId)
    .maybeSingle();
  if (weekError || (week as { phase?: string } | null)?.phase !== "deload") return;

  const { data: sessions, error: sessionsError } = await supabase
    .from("training_sessions")
    .select("status")
    .eq("training_week_id", workout.trainingWeekId)
    .eq("user_id", workout.userId);
  if (sessionsError || !sessions?.length) return;
  const isDeloadComplete = (sessions as Array<{ status: string }>).every((session) =>
    ["completed", "skipped"].includes(session.status),
  );
  if (!isDeloadComplete) return;
  await supabase
    .from("training_blocks")
    .update({ status: "review" })
    .eq("id", workout.blockId)
    .eq("user_id", workout.userId)
    .in("status", ["active", "deload"]);
}

export function useActiveWorkout(userId: string | undefined): ActiveWorkoutState {
  const [workout, setWorkout] = useState<PersistedActiveWorkout | null>(null);
  const [isRestoring, setIsRestoring] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);
  const workoutRef = useRef<PersistedActiveWorkout | null>(null);
  const lastSyncedUpdatedAt = useRef<string | null>(null);

  useEffect(() => {
    const restored = userId ? loadActiveWorkout(userId) : null;
    workoutRef.current = restored;
    setWorkout(restored);
    setIsRestoring(false);
  }, [userId]);

  const commit = useCallback((next: PersistedActiveWorkout | null) => {
    workoutRef.current = next;
    setWorkout(next);
    if (next) saveActiveWorkout(next);
  }, []);

  const syncNow = useCallback(async () => {
    const current = workoutRef.current;
    if (!current || !isSupabaseConfigured()) return current;
    try {
      const supabase = createClient();
      const sessionRequest = current.serverSessionId
        ? supabase
            .from("training_sessions")
            .update(sessionPayload(current))
            .eq("id", current.serverSessionId)
            .eq("user_id", current.userId)
            .in("status", ["planned", "in_progress"])
            .select("id")
            .single()
        : supabase
            .from("training_sessions")
            .upsert(sessionPayload(current), {
              onConflict: "user_id,client_session_id",
            })
            .select("id")
            .single();
      const { data: session, error: sessionError } = await sessionRequest;
      if (sessionError) throw new Error(sessionError.message);
      const serverSessionId = (session as { id: string }).id;
      const next = { ...current, serverSessionId, updatedAt: new Date().toISOString() };
      const completedSets = next.exercises.flatMap((exercise) =>
        exercise.setsLogged
          .filter((set) => set.completed)
          .map((set) => ({
            user_id: next.userId,
            training_session_id: serverSessionId,
            prescription_id: exercise.id,
            set_number: set.setNumber,
            is_warmup: set.isWarmup,
            load_kg: set.weightKg,
            repetitions: set.repetitions,
            rir: set.rir,
            rpe: set.rpe,
            completed: true,
          })),
      );
      if (completedSets.length) {
        const { error: setError } = await supabase
          .from("training_set_logs")
          .upsert(completedSets, {
            onConflict: "training_session_id,prescription_id,set_number,is_warmup",
          });
        if (setError) throw new Error(setError.message);
      }
      commit(next);
      lastSyncedUpdatedAt.current = next.updatedAt;
      setSyncError(null);
      return next;
    } catch (error) {
      setSyncError(
        error instanceof Error
          ? error.message
          : "Workout sync will retry when possible.",
      );
      return current;
    }
  }, [commit]);

  useEffect(() => {
    if (!workout || !isSupabaseConfigured()) return;
    if (lastSyncedUpdatedAt.current === workout.updatedAt) return;
    const timer = window.setTimeout(() => void syncNow(), 900);
    return () => window.clearTimeout(timer);
  }, [syncNow, workout]);

  const startWorkout = useCallback(
    (input: StartWorkoutInput) => {
      const now = new Date().toISOString();
      const next: PersistedActiveWorkout = {
        clientSessionId: createClientSessionId(),
        userId: input.userId,
        programmeId: input.programmeId,
        blockId: input.blockId,
        trainingWeekId: input.trainingWeekId,
        trainingDayId: input.trainingDayId,
        workoutName: input.workoutName,
        blockNumber: input.blockNumber,
        weekNumber: input.weekNumber,
        startedAt: now,
        currentExerciseIndex: 0,
        exercises: input.exercises,
        note: "",
        timer: null,
        serverSessionId: input.sessionId ?? null,
        updatedAt: now,
      };
      commit(next);
      return next;
    },
    [commit],
  );

  const updateWorkout = useCallback(
    (updater: (current: PersistedActiveWorkout) => PersistedActiveWorkout) => {
      const current = workoutRef.current;
      if (!current) return;
      commit({ ...updater(current), updatedAt: new Date().toISOString() });
    },
    [commit],
  );

  const updateSet = useCallback(
    (exerciseId: string, setId: string, patch: Partial<TrainingSet>) => {
      updateWorkout((current) => ({
        ...current,
        exercises: current.exercises.map((exercise) =>
          exercise.id !== exerciseId
            ? exercise
            : {
                ...exercise,
                setsLogged: exercise.setsLogged.map((set) =>
                  set.id === setId ? { ...set, ...patch } : set,
                ),
              },
        ),
      }));
    },
    [updateWorkout],
  );

  const setCurrentExerciseIndex = useCallback(
    (index: number) =>
      updateWorkout((current) => ({ ...current, currentExerciseIndex: index })),
    [updateWorkout],
  );
  const setTimer = useCallback(
    (timer: WorkoutTimerState | null) =>
      updateWorkout((current) => ({ ...current, timer })),
    [updateWorkout],
  );
  const setNote = useCallback(
    (note: string) => updateWorkout((current) => ({ ...current, note })),
    [updateWorkout],
  );
  const discardWorkout = useCallback(() => {
    if (workoutRef.current) clearActiveWorkout(workoutRef.current.userId);
    commit(null);
  }, [commit]);

  const completeWorkout = useCallback(
    async (summary: Record<string, number>) => {
      const synced = await syncNow();
      if (!synced || !isSupabaseConfigured()) {
        if (synced) clearActiveWorkout(synced.userId);
        commit(null);
        return;
      }
      if (!synced.serverSessionId)
        throw new Error("The workout has not reached the server yet.");
      const supabase = createClient();
      const { data: completed, error } = await supabase
        .from("training_sessions")
        .update({
          status: "completed",
          completed_at: new Date().toISOString(),
          completed_client_at: new Date().toISOString(),
          duration_minutes: summary.durationMinutes,
          note: synced.note || null,
          completion_summary: summary,
          active_snapshot: synced,
        })
        .eq("id", synced.serverSessionId)
        .eq("user_id", synced.userId)
        .eq("status", "in_progress")
        .select("id")
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!completed) {
        const { data: existing, error: existingError } = await supabase
          .from("training_sessions")
          .select("status")
          .eq("id", synced.serverSessionId)
          .eq("user_id", synced.userId)
          .maybeSingle();
        if (
          existingError ||
          !isIdempotentCompletionSuccess(
            false,
            (existing as { status?: string } | null)?.status,
          )
        ) {
          throw new Error("This workout could not be completed safely. Please retry.");
        }
      }
      await transitionCompletedDeloadToReview(synced);
      clearActiveWorkout(synced.userId);
      commit(null);
    },
    [commit, syncNow],
  );

  return {
    workout,
    isRestoring,
    syncError,
    startWorkout,
    updateWorkout,
    updateSet,
    setCurrentExerciseIndex,
    setTimer,
    setNote,
    syncNow,
    completeWorkout,
    discardWorkout,
  };
}
