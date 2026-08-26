"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  createDemoTrainingDashboard,
  isDevelopmentTrainingDemoEnabled,
} from "@/lib/training/mock-data";
import { getSuggestedLoad } from "@/lib/training/engine";
import {
  buildExerciseHistory,
  previousPerformanceByExercise,
  volumeBySession,
  type CompletedSetRecord,
} from "@/lib/training/history";
import {
  calculateBlockStatistics,
  deriveDeloadExercise,
} from "@/lib/training/workout-persistence";
import type {
  ActiveExercise,
  DeloadStrategy,
  ProgrammeStatus,
  ProgressionMethod,
  TrainingDashboardData,
  TrainingDayPlan,
} from "@/lib/training/types";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/client";

interface TrainingQueryState {
  data: TrainingDashboardData | null;
  error: Error | null;
  isLoading: boolean;
  reload: () => Promise<void>;
}

type RawProgramme = {
  id: string;
  name: string;
  primary_goal: string;
  status: ProgrammeStatus;
};

type RawBlock = {
  id: string;
  block_number: number;
  productive_weeks: number;
  starts_on: string;
  planned_ends_on: string;
  status: "planned" | "active" | "deload" | "review" | "completed";
  priority_muscles: string[];
  deload_strategy: DeloadStrategy;
};

type RawTrainingDay = {
  id: string;
  name: string;
  focus: string;
  estimated_duration_minutes: number;
  day_order: number;
  preferred_day_of_week: number | null;
};

type RawPrescription = {
  id: string;
  training_day_id: string;
  exercise_id: string;
  working_sets: number;
  rep_min: number;
  rep_max: number;
  rest_seconds: number;
  load_increment_kg: number | null;
  target_rir: number;
  progression_method: ProgressionMethod;
  reason_for_selection: string;
};

type RawExercise = {
  id: string;
  name: string;
  movement_pattern: string;
  primary_muscles: string[];
  load_increment_kg: number;
};

type RawSession = {
  id: string;
  block_id: string;
  training_day_id: string;
  training_week_id: string | null;
  scheduled_for: string | null;
  completed_at: string | null;
  duration_minutes: number | null;
  status: "planned" | "in_progress" | "completed" | "skipped";
};

type RawSetLog = {
  training_session_id: string;
  prescription_id: string;
  load_kg: number | null;
  repetitions: number | null;
  rir: number | null;
  is_warmup: boolean;
  completed: boolean;
};

function daysBetween(from: string, to: Date) {
  const start = new Date(`${from}T12:00:00`).getTime();
  const end = new Date(to.getFullYear(), to.getMonth(), to.getDate()).getTime();
  return Math.floor((end - start) / 86_400_000);
}

function createEmptyDashboard(): TrainingDashboardData {
  return {
    programme: null,
    block: null,
    plannedSessionsThisWeek: 0,
    completedSessionsThisWeek: 0,
    today: null,
    nextWorkout: null,
    weekPlans: [],
    recentSessions: [],
    activeWorkout: null,
    exerciseHistory: [],
    statistics: null,
    isDemo: false,
  };
}

function toTrainingDay(
  raw: RawTrainingDay,
  prescriptions: RawPrescription[],
  exercises: Map<string, RawExercise>,
): TrainingDayPlan {
  return {
    id: raw.id,
    name: raw.name,
    focus: raw.focus,
    estimatedMinutes: raw.estimated_duration_minutes,
    exercises: prescriptions
      .filter((prescription) => prescription.training_day_id === raw.id)
      .map((prescription) => {
        const exercise = exercises.get(prescription.exercise_id);
        if (!exercise) return null;
        return {
          id: prescription.id,
          exerciseId: exercise.id,
          exerciseName: exercise.name,
          movementPattern: exercise.movement_pattern,
          primaryMuscles: exercise.primary_muscles,
          sets: prescription.working_sets,
          repMin: prescription.rep_min,
          repMax: prescription.rep_max,
          restSeconds: prescription.rest_seconds,
          loadIncrementKg: prescription.load_increment_kg ?? exercise.load_increment_kg,
          targetRir: prescription.target_rir,
          progressionMethod: prescription.progression_method,
          reasonForSelection: prescription.reason_for_selection,
        };
      })
      .filter((prescription): prescription is NonNullable<typeof prescription> =>
        Boolean(prescription),
      ),
  };
}

function createActiveExercises(
  days: TrainingDayPlan[],
  previousByExercise = new Map<string, ActiveExercise["previousPerformance"]>(),
): ActiveExercise[] {
  return (
    days[0]?.exercises.map((exercise) => {
      const previousPerformance = previousByExercise.get(exercise.exerciseId) ?? null;
      const suggestedWeightKg = getSuggestedLoad(exercise, previousPerformance);
      return {
        ...exercise,
        previousPerformance,
        suggestedWeightKg,
        setsLogged: Array.from({ length: exercise.sets }, (_, index) => ({
          id: `${exercise.id}-${index + 1}`,
          setNumber: index + 1,
          isWarmup: false,
          weightKg: suggestedWeightKg,
          repetitions: exercise.repMin,
          rir: exercise.targetRir,
          rpe: null,
          completed: false,
        })),
      };
    }) ?? []
  );
}

export function useTrainingDashboard(
  userId: string | undefined,
  referenceDate: Date,
): TrainingQueryState {
  const [data, setData] = useState<TrainingDashboardData | null>(null);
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
    const { data: programmeData, error: programmeError } = await supabase
      .from("training_programmes")
      .select("id, name, primary_goal, status")
      .eq("user_id", userId)
      .in("status", ["active", "planned"])
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (programmeError) {
      setError(new Error(programmeError.message));
      setData(createEmptyDashboard());
      setIsLoading(false);
      return;
    }
    if (!programmeData) {
      setData(createEmptyDashboard());
      setError(null);
      setIsLoading(false);
      return;
    }

    const programme = programmeData as RawProgramme;
    const { data: blockData, error: blockError } = await supabase
      .from("training_blocks")
      .select(
        "id, block_number, productive_weeks, starts_on, planned_ends_on, status, priority_muscles, deload_strategy",
      )
      .eq("user_id", userId)
      .eq("programme_id", programme.id)
      .in("status", ["active", "deload", "review", "planned"])
      .order("block_number", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (blockError || !blockData) {
      setData({
        ...createEmptyDashboard(),
        programme: {
          id: programme.id,
          name: programme.name,
          primaryGoal: programme.primary_goal,
          priorities: [],
          status: programme.status,
        },
      });
      setError(blockError ? new Error(blockError.message) : null);
      setIsLoading(false);
      return;
    }

    const block = blockData as RawBlock;
    const { data: trainingDayData, error: daysError } = await supabase
      .from("training_days")
      .select(
        "id, name, focus, estimated_duration_minutes, day_order, preferred_day_of_week",
      )
      .eq("user_id", userId)
      .eq("block_id", block.id)
      .eq("is_active", true)
      .order("day_order");
    const rawDays = (trainingDayData ?? []) as RawTrainingDay[];
    const { data: prescriptionData, error: prescriptionError } = rawDays.length
      ? await supabase
          .from("exercise_prescriptions")
          .select(
            "id, training_day_id, exercise_id, working_sets, rep_min, rep_max, rest_seconds, load_increment_kg, target_rir, progression_method, reason_for_selection",
          )
          .eq("user_id", userId)
          .in(
            "training_day_id",
            rawDays.map((day) => day.id),
          )
      : { data: [], error: null };
    const rawPrescriptions = (prescriptionData ?? []) as RawPrescription[];
    const exerciseIds = [
      ...new Set(rawPrescriptions.map((prescription) => prescription.exercise_id)),
    ];
    const { data: exerciseData, error: exerciseError } = exerciseIds.length
      ? await supabase
          .from("exercise_library")
          .select("id, name, movement_pattern, primary_muscles, load_increment_kg")
          .in("id", exerciseIds)
      : { data: [], error: null };
    const exerciseMap = new Map(
      ((exerciseData ?? []) as RawExercise[]).map((exercise) => [
        exercise.id,
        exercise,
      ]),
    );
    const weekPlans = rawDays.map((day) =>
      toTrainingDay(day, rawPrescriptions, exerciseMap),
    );
    const currentWeek = Math.max(
      1,
      Math.min(
        block.productive_weeks + 1,
        Math.floor(daysBetween(block.starts_on, referenceDate) / 7) + 1,
      ),
    );
    const phase =
      block.status === "deload" || currentWeek === block.productive_weeks + 1
        ? "deload"
        : block.status === "review"
          ? "review"
          : "productive";
    const { data: sessionData, error: sessionError } = await supabase
      .from("training_sessions")
      .select(
        "id, block_id, training_day_id, training_week_id, scheduled_for, completed_at, duration_minutes, status",
      )
      .eq("user_id", userId)
      .order("completed_at", { ascending: false });
    const allSessions = (sessionData ?? []) as RawSession[];
    const { data: blockNumberData, error: blockNumbersError } = await supabase
      .from("training_blocks")
      .select("id, block_number")
      .eq("user_id", userId);
    const blockNumberById = new Map(
      ((blockNumberData ?? []) as Array<{ id: string; block_number: number }>).map(
        (item) => [item.id, item.block_number],
      ),
    );
    const sessions = allSessions.filter((session) => {
      const sessionDay = rawDays.find((day) => day.id === session.training_day_id);
      return Boolean(sessionDay);
    });
    const completedSessionIds = allSessions
      .filter((session) => session.status === "completed")
      .map((session) => session.id);
    const { data: setLogData, error: setLogError } = completedSessionIds.length
      ? await supabase
          .from("training_set_logs")
          .select(
            "training_session_id, prescription_id, load_kg, repetitions, rir, is_warmup, completed",
          )
          .eq("user_id", userId)
          .in("training_session_id", completedSessionIds)
      : { data: [], error: null };
    const rawSetLogs = (setLogData ?? []) as RawSetLog[];
    const historicalPrescriptionIds = [
      ...new Set(rawSetLogs.map((set) => set.prescription_id)),
    ];
    const missingPrescriptionIds = historicalPrescriptionIds.filter(
      (id) => !rawPrescriptions.some((prescription) => prescription.id === id),
    );
    const { data: historicalPrescriptionData, error: historyPrescriptionError } =
      missingPrescriptionIds.length
        ? await supabase
            .from("exercise_prescriptions")
            .select("id, training_day_id, exercise_id")
            .eq("user_id", userId)
            .in("id", missingPrescriptionIds)
        : { data: [], error: null };
    const historicalExerciseIds = (
      (historicalPrescriptionData ?? []) as Array<
        Pick<RawPrescription, "id" | "training_day_id" | "exercise_id">
      >
    ).map((prescription) => prescription.exercise_id);
    const missingExerciseIds = historicalExerciseIds.filter(
      (id) => !exerciseMap.has(id),
    );
    const { data: historicalExerciseData, error: historyExerciseError } =
      missingExerciseIds.length
        ? await supabase
            .from("exercise_library")
            .select("id, name, movement_pattern, primary_muscles, load_increment_kg")
            .in("id", missingExerciseIds)
        : { data: [], error: null };
    ((historicalExerciseData ?? []) as RawExercise[]).forEach((exercise) =>
      exerciseMap.set(exercise.id, exercise),
    );
    const prescriptionToExercise = new Map<string, string>(
      rawPrescriptions.map((prescription) => [
        prescription.id,
        prescription.exercise_id,
      ]),
    );
    (
      (historicalPrescriptionData ?? []) as Array<
        Pick<RawPrescription, "id" | "exercise_id">
      >
    ).forEach((prescription) =>
      prescriptionToExercise.set(prescription.id, prescription.exercise_id),
    );
    const sessionById = new Map(allSessions.map((session) => [session.id, session]));
    const setRecords: CompletedSetRecord[] = rawSetLogs.flatMap((set) => {
      const session = sessionById.get(set.training_session_id);
      const exercise = exerciseMap.get(
        prescriptionToExercise.get(set.prescription_id) ?? "",
      );
      if (!session || !exercise) return [];
      return [
        {
          sessionId: session.id,
          sessionDate:
            session.completed_at?.slice(0, 10) ?? session.scheduled_for ?? "",
          blockNumber: blockNumberById.get(session.block_id) ?? block.block_number,
          exerciseId: exercise.id,
          exerciseName: exercise.name,
          loadKg: set.load_kg,
          repetitions: set.repetitions,
          rir: set.rir,
          isWarmup: set.is_warmup,
          completed: set.completed,
        },
      ];
    });
    const history = buildExerciseHistory(setRecords);
    const previousByExercise = previousPerformanceByExercise(setRecords);
    const sessionVolumes = volumeBySession(setRecords);
    const referenceKey = referenceDate.toISOString().slice(0, 10);
    const planByDayId = new Map(weekPlans.map((day) => [day.id, day]));
    const activeSession = sessions.find((session) => session.status === "in_progress");
    const scheduledToday = sessions.find(
      (session) =>
        session.status === "planned" && session.scheduled_for === referenceKey,
    );
    const overdueSession = sessions
      .filter(
        (session) =>
          session.status === "planned" &&
          session.scheduled_for !== null &&
          session.scheduled_for <= referenceKey,
      )
      .sort((left, right) =>
        (left.scheduled_for ?? "").localeCompare(right.scheduled_for ?? ""),
      )[0];
    const nextPlannedSession = sessions
      .filter(
        (session) => session.status === "planned" && session.scheduled_for !== null,
      )
      .sort((left, right) =>
        (left.scheduled_for ?? "").localeCompare(right.scheduled_for ?? ""),
      )[0];
    const chosenSession =
      activeSession ?? scheduledToday ?? overdueSession ?? nextPlannedSession;
    const today = chosenSession
      ? (planByDayId.get(chosenSession.training_day_id) ?? null)
      : null;
    const nextWorkout = nextPlannedSession
      ? (planByDayId.get(nextPlannedSession.training_day_id) ?? null)
      : null;
    const currentWeekStart = new Date(`${block.starts_on}T12:00:00`);
    currentWeekStart.setDate(currentWeekStart.getDate() + (currentWeek - 1) * 7);
    const currentWeekEnd = new Date(currentWeekStart);
    currentWeekEnd.setDate(currentWeekEnd.getDate() + 6);
    const currentWeekKey = currentWeekStart.toISOString().slice(0, 10);
    const currentWeekEndKey = currentWeekEnd.toISOString().slice(0, 10);
    const sessionsThisWeek = sessions.filter((session) => {
      const key = session.scheduled_for ?? session.completed_at?.slice(0, 10) ?? "";
      return key >= currentWeekKey && key <= currentWeekEndKey;
    });
    const completedSessionsThisWeek = sessionsThisWeek.filter(
      (session) => session.status === "completed",
    ).length;
    const activeExercises = today
      ? createActiveExercises([today], previousByExercise).map((exercise) =>
          phase === "deload"
            ? deriveDeloadExercise(
                exercise,
                block.deload_strategy,
                exercise.loadIncrementKg,
              )
            : exercise,
        )
      : [];
    const blockSessions = sessions.filter((session) => session.block_id === block.id);
    const blockSetRecords = setRecords.filter((record) =>
      blockSessions.some((session) => session.id === record.sessionId),
    );
    const statistics = calculateBlockStatistics({
      plannedSessions: blockSessions.length,
      completedSessions: blockSessions.filter(
        (session) => session.status === "completed",
      ).length,
      productiveWeeks: block.productive_weeks,
      currentWeek,
      completedWorkoutVolumesKg: [...volumeBySession(blockSetRecords).values()],
      workingSets: blockSetRecords.map((record, index) => ({
        id: `${record.sessionId}-${index}`,
        setNumber: index + 1,
        isWarmup: record.isWarmup,
        weightKg: record.loadKg,
        repetitions: record.repetitions,
        rir: record.rir,
        rpe: null,
        completed: record.completed,
      })),
    });

    setData({
      programme: {
        id: programme.id,
        name: programme.name,
        primaryGoal: programme.primary_goal,
        priorities: block.priority_muscles,
        status: programme.status,
      },
      block: {
        id: block.id,
        number: block.block_number,
        productiveWeeks: block.productive_weeks,
        currentWeek,
        phase,
        startDate: block.starts_on,
        plannedEndDate: block.planned_ends_on,
        deloadStrategy: block.deload_strategy,
      },
      plannedSessionsThisWeek: sessionsThisWeek.length,
      completedSessionsThisWeek,
      today,
      nextWorkout,
      weekPlans,
      recentSessions: sessions
        .filter((session) => session.status === "completed")
        .slice(0, 6)
        .map((session) => ({
          id: session.id,
          date: session.completed_at?.slice(0, 10) ?? session.scheduled_for ?? "",
          name:
            weekPlans.find((day) => day.id === session.training_day_id)?.name ??
            "Training session",
          durationMinutes: session.duration_minutes ?? 0,
          volumeKg: sessionVolumes.get(session.id) ?? 0,
          completed: true,
        })),
      activeWorkout: today
        ? {
            sessionId: chosenSession.id,
            trainingWeekId: chosenSession.training_week_id,
            trainingDay: today,
            exercises: activeExercises,
            startedAt: referenceDate.toISOString(),
          }
        : null,
      exerciseHistory: history,
      statistics,
      isDemo: false,
    });
    const queryError =
      daysError ??
      prescriptionError ??
      exerciseError ??
      sessionError ??
      setLogError ??
      historyPrescriptionError ??
      historyExerciseError ??
      blockNumbersError;
    setError(queryError ? new Error(queryError.message) : null);
    setIsLoading(false);
  }, [referenceDate, userId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { data, error, isLoading, reload };
}

export function useTrainingDataSource(userId: string | undefined, referenceDate: Date) {
  const query = useTrainingDashboard(userId, referenceDate);
  return useMemo(
    () => ({
      ...query,
      data: isDevelopmentTrainingDemoEnabled()
        ? createDemoTrainingDashboard(referenceDate)
        : query.data,
    }),
    [query, referenceDate],
  );
}
