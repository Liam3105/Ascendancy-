"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";
import type { Database } from "@/types/database";

type Tables = Database["public"]["Tables"];
type OwnedTable = Exclude<keyof Tables, "profiles">;
type Row<TableName extends keyof Tables> = Tables[TableName]["Row"];

interface QueryState<Data> {
  data: Data | null;
  error: Error | null;
  isLoading: boolean;
  reload: () => Promise<void>;
}

export function useProfile(userId?: string): QueryState<Row<"profiles">> {
  const [data, setData] = useState<Row<"profiles"> | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [isLoading, setIsLoading] = useState(Boolean(userId));

  const reload = useCallback(async () => {
    if (!userId || !isSupabaseConfigured()) {
      setData(null);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    const { data: profile, error: queryError } = await createClient()
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .maybeSingle();
    setData(profile);
    setError(queryError ? new Error(queryError.message) : null);
    setIsLoading(false);
  }, [userId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, error, isLoading, reload };
}

export function useOwnedCollection<TableName extends OwnedTable>(
  table: TableName,
  userId?: string,
  orderBy = "created_at",
): QueryState<Row<TableName>[]> {
  const [data, setData] = useState<Row<TableName>[] | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [isLoading, setIsLoading] = useState(Boolean(userId));

  const reload = useCallback(async () => {
    if (!userId || !isSupabaseConfigured()) {
      setData(null);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    const { data: records, error: queryError } = await createClient()
      .from(table)
      .select("*")
      .eq("user_id", userId)
      .order(orderBy, { ascending: false });
    setData((records ?? []) as Row<TableName>[]);
    setError(queryError ? new Error(queryError.message) : null);
    setIsLoading(false);
  }, [orderBy, table, userId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, error, isLoading, reload };
}

export const useGoals = (userId?: string) =>
  useOwnedCollection("goals", userId, "target_date");
export const useWeightLogs = (userId?: string) =>
  useOwnedCollection("weight_logs", userId, "logged_on");
export const useDailyCheckins = (userId?: string) =>
  useOwnedCollection("daily_checkins", userId, "checked_in_on");
export const useWorkouts = (userId?: string) => useOwnedCollection("workouts", userId);
export const useWorkoutSessions = (userId?: string) =>
  useOwnedCollection("workout_sessions", userId, "performed_at");
export const useExercises = (userId?: string) =>
  useOwnedCollection("exercises", userId, "name");
export const useWorkoutExercises = (userId?: string) =>
  useOwnedCollection("workout_exercises", userId, "position");
export const useNutritionLogs = (userId?: string) =>
  useOwnedCollection("nutrition_logs", userId, "logged_at");
export const useMeasurements = (userId?: string) =>
  useOwnedCollection("measurements", userId, "measured_on");
export const useProgressPhotos = (userId?: string) =>
  useOwnedCollection("progress_photos", userId, "captured_on");
export const useMilestones = (userId?: string) =>
  useOwnedCollection("milestones", userId, "achieved_on");
