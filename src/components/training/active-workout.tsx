"use client";

import { Check, ChevronDown, Minus, Pause, Play, Plus, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { TrainingEmptyState } from "@/components/training/training-empty-state";
import { useActiveWorkout } from "@/hooks/use-active-workout";
import { useAuth } from "@/hooks/use-auth";
import { useTrainingDataSource } from "@/hooks/use-training-data";
import { useProfile } from "@/hooks/use-user-data";
import {
  calculateWorkoutSummary,
  displayLoad,
  storageLoad,
} from "@/lib/training/workout-persistence";
import type { TrainingSet } from "@/lib/training/types";

interface ActiveWorkoutProps {
  referenceDate: string;
}

function formatElapsed(startedAt: string, now: number) {
  const seconds = Math.max(
    0,
    Math.floor((now - new Date(startedAt).getTime()) / 1_000),
  );
  return `${String(Math.floor(seconds / 60)).padStart(2, "0")}:${String(seconds % 60).padStart(2, "0")}`;
}

function formatRest(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function ActiveWorkout({ referenceDate }: ActiveWorkoutProps) {
  const nowDate = new Date(referenceDate);
  const { user } = useAuth();
  const profile = useProfile(user?.id);
  const training = useTrainingDataSource(user?.id, nowDate);
  const active = useActiveWorkout(user?.id);
  const [now, setNow] = useState(Date.now());
  const [openExercise, setOpenExercise] = useState<string | null>(null);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [finished, setFinished] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const units = profile.data?.unit_preference ?? "metric";
  const workout = active.workout;

  useEffect(() => {
    if (
      !user ||
      active.isRestoring ||
      finished ||
      workout ||
      !training.data?.programme ||
      !training.data.block ||
      !training.data.activeWorkout
    ) {
      return;
    }
    const created = active.startWorkout({
      userId: user.id,
      programmeId: training.data.programme.id,
      blockId: training.data.block.id,
      trainingWeekId: training.data.activeWorkout.trainingWeekId,
      trainingDayId: training.data.activeWorkout.trainingDay.id,
      workoutName: training.data.activeWorkout.trainingDay.name,
      blockNumber: training.data.block.number,
      weekNumber: training.data.block.currentWeek,
      exercises: training.data.activeWorkout.exercises,
    });
    setOpenExercise(created.exercises[0]?.id ?? null);
  }, [active, finished, training.data, user, workout]);

  useEffect(() => {
    if (workout && openExercise === null) {
      setOpenExercise(workout.exercises[workout.currentExerciseIndex]?.id ?? null);
    }
  }, [openExercise, workout]);

  useEffect(() => {
    if (!workout) return;
    const interval = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(interval);
  }, [workout]);

  useEffect(() => {
    if (!workout?.timer?.startedAt || workout.timer.isPaused) return;
    const elapsed = Math.floor(
      (Date.now() - new Date(workout.timer.startedAt).getTime()) / 1_000,
    );
    const remaining = Math.max(0, workout.timer.durationSeconds - elapsed);
    if (remaining !== workout.timer.remainingSeconds) {
      active.setTimer({ ...workout.timer, remainingSeconds: remaining });
    }
    if (remaining === 0) active.setTimer(null);
  }, [active, now, workout?.timer]);

  const summary = useMemo(
    () =>
      workout
        ? calculateWorkoutSummary(workout.exercises, workout.startedAt, new Date(now))
        : null,
    [now, workout],
  );

  if (active.isRestoring) {
    return (
      <main className="grid min-h-dvh place-items-center bg-background text-sm text-muted-foreground">
        Restoring workout…
      </main>
    );
  }
  if (finished) {
    return (
      <main className="grid min-h-dvh place-items-center bg-background px-4 text-center text-foreground">
        <section className="w-full max-w-sm rounded-3xl border border-emerald-400/20 bg-card p-6 shadow-2xl">
          <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-emerald-400/10 text-emerald-300">
            <Check className="size-6" />
          </span>
          <h1 className="mt-4 text-2xl font-semibold tracking-tight">
            Workout complete
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            {notice ?? "Your session has been saved."}
          </p>
          <Button asChild className="mt-6 h-12 w-full">
            <Link href="/workouts">Back to workouts</Link>
          </Button>
        </section>
      </main>
    );
  }
  if (!user || !workout || !summary) {
    return (
      <main className="min-h-dvh bg-background px-4 py-6">
        <TrainingEmptyState />
      </main>
    );
  }
  const currentWorkout = workout;
  const currentSummary = summary;

  function updateSet(exerciseId: string, setId: string, patch: Partial<TrainingSet>) {
    active.updateSet(exerciseId, setId, patch);
    if (patch.completed) {
      const exercise = currentWorkout.exercises.find((item) => item.id === exerciseId);
      const set = exercise?.setsLogged.find((item) => item.id === setId);
      if (exercise && set && !set.completed && !set.isWarmup) {
        active.setTimer({
          durationSeconds: exercise.restSeconds,
          remainingSeconds: exercise.restSeconds,
          startedAt: new Date().toISOString(),
          isPaused: false,
        });
      }
    }
  }

  function addSet(exerciseId: string) {
    active.updateWorkout((current) => ({
      ...current,
      exercises: current.exercises.map((exercise) => {
        if (exercise.id !== exerciseId) return exercise;
        const previous = exercise.setsLogged.at(-1);
        const nextNumber =
          Math.max(...exercise.setsLogged.map((set) => set.setNumber), 0) + 1;
        return {
          ...exercise,
          setsLogged: [
            ...exercise.setsLogged,
            {
              id: `${exercise.id}-${Date.now()}`,
              setNumber: nextNumber,
              isWarmup: false,
              weightKg: previous?.weightKg ?? exercise.suggestedWeightKg,
              repetitions: previous?.repetitions ?? exercise.repMin,
              rir: previous?.rir ?? exercise.targetRir,
              rpe: null,
              completed: false,
            },
          ],
        };
      }),
    }));
  }

  function deleteSet(exerciseId: string, setId: string) {
    active.updateWorkout((current) => ({
      ...current,
      exercises: current.exercises.map((exercise) =>
        exercise.id !== exerciseId
          ? exercise
          : {
              ...exercise,
              setsLogged: exercise.setsLogged.filter((set) => set.id !== setId),
            },
      ),
    }));
  }

  function finish() {
    if (currentSummary.incompleteExercises > 0 && !confirmFinish) {
      setConfirmFinish(true);
      return;
    }
    void active
      .completeWorkout({
        durationMinutes: currentSummary.durationMinutes,
        exercisesCompleted: currentSummary.exercisesCompleted,
        exercisesTotal: currentSummary.exercisesTotal,
        workingSets: currentSummary.workingSets,
        totalRepetitions: currentSummary.totalRepetitions,
        totalVolumeKg: currentSummary.totalVolumeKg,
      })
      .then(() => {
        setFinished(true);
        setNotice(
          "Workout saved. Your history and progression will update from this session.",
        );
      })
      .catch((error: unknown) =>
        setNotice(error instanceof Error ? error.message : "Unable to finish workout."),
      );
  }

  const currentTimer = workout.timer;
  return (
    <main className="min-h-dvh bg-background pb-6 text-foreground">
      <header className="sticky top-0 z-20 border-b border-border bg-[#0d0e11]/95 px-4 pb-3 pt-[max(1rem,env(safe-area-inset-top))] backdrop-blur">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-emerald-300">
              Block {workout.blockNumber} · Week {workout.weekNumber}
            </p>
            <h1 className="mt-1 text-lg font-semibold tracking-tight">
              {workout.workoutName}
            </h1>
          </div>
          <div className="text-right">
            <p className="font-mono text-base tabular-nums">
              {formatElapsed(workout.startedAt, now)}
            </p>
            <p className="mt-0.5 text-[11px] text-muted-foreground">
              {summary.exercisesCompleted}/{summary.exercisesTotal} exercises
            </p>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-2xl space-y-3 px-4 pt-4">
        {active.syncError ? (
          <p className="rounded-xl border border-amber-300/20 bg-amber-300/[0.06] p-3 text-sm leading-5 text-amber-100">
            Saved safely on this device. Server sync will retry: {active.syncError}
          </p>
        ) : null}
        {currentTimer ? (
          <section className="sticky top-[4.9rem] z-10 rounded-2xl border border-emerald-400/20 bg-[#14221d]/95 p-3 shadow-xl backdrop-blur">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-emerald-300">
                  Rest timer
                </p>
                <p className="mt-0.5 font-mono text-2xl tabular-nums">
                  {formatRest(currentTimer.remainingSeconds)}
                </p>
              </div>
              <div className="flex gap-1">
                <button
                  aria-label={currentTimer.isPaused ? "Resume timer" : "Pause timer"}
                  className="grid size-10 place-items-center rounded-xl bg-white/[0.08]"
                  onClick={() =>
                    active.setTimer(
                      currentTimer.isPaused
                        ? {
                            ...currentTimer,
                            isPaused: false,
                            startedAt: new Date(
                              Date.now() -
                                (currentTimer.durationSeconds -
                                  currentTimer.remainingSeconds) *
                                  1_000,
                            ).toISOString(),
                          }
                        : { ...currentTimer, isPaused: true },
                    )
                  }
                  type="button"
                >
                  {currentTimer.isPaused ? (
                    <Play className="size-4" />
                  ) : (
                    <Pause className="size-4" />
                  )}
                </button>
                <button
                  className="grid size-10 place-items-center rounded-xl bg-white/[0.08] text-sm font-medium"
                  onClick={() =>
                    active.setTimer({
                      ...currentTimer,
                      durationSeconds: currentTimer.remainingSeconds + 30,
                      remainingSeconds: currentTimer.remainingSeconds + 30,
                      startedAt: new Date().toISOString(),
                      isPaused: false,
                    })
                  }
                  type="button"
                >
                  +30
                </button>
                <label className="grid size-10 place-items-center overflow-hidden rounded-xl bg-white/[0.08]">
                  <span className="sr-only">Custom rest duration in seconds</span>
                  <input
                    aria-label="Custom rest duration in seconds"
                    className="h-full w-full bg-transparent px-1 text-center text-xs text-foreground outline-none"
                    inputMode="numeric"
                    min="0"
                    onChange={(event) => {
                      const duration = Math.min(
                        600,
                        Math.max(0, Number(event.target.value)),
                      );
                      active.setTimer({
                        ...currentTimer,
                        durationSeconds: duration,
                        remainingSeconds: duration,
                        startedAt: new Date().toISOString(),
                        isPaused: false,
                      });
                    }}
                    type="number"
                    value={currentTimer.durationSeconds}
                  />
                </label>
                <button
                  aria-label="Skip rest"
                  className="grid size-10 place-items-center rounded-xl bg-white/[0.08]"
                  onClick={() => active.setTimer(null)}
                  type="button"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>
          </section>
        ) : null}

        {workout.exercises.map((exercise, index) => {
          const open = openExercise === exercise.id;
          return (
            <section
              className="overflow-hidden rounded-2xl border border-border bg-card"
              key={exercise.id}
            >
              <button
                className="flex w-full items-start justify-between gap-3 p-4 text-left"
                onClick={() => {
                  setOpenExercise(open ? null : exercise.id);
                  active.setCurrentExerciseIndex(index);
                }}
                type="button"
              >
                <div>
                  <p className="text-xs text-muted-foreground">Exercise {index + 1}</p>
                  <h2 className="mt-1 text-base font-semibold">
                    {exercise.exerciseName}
                  </h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {exercise.sets} sets · {exercise.repMin}–{exercise.repMax} reps ·{" "}
                    {exercise.targetRir} RIR · {exercise.restSeconds}s rest
                  </p>
                </div>
                <ChevronDown
                  className={
                    "mt-2 size-4 text-muted-foreground transition " +
                    (open ? "rotate-180" : "")
                  }
                />
              </button>
              {open ? (
                <div className="border-t border-border p-3">
                  <div className="mb-3 grid grid-cols-2 gap-2">
                    <p className="rounded-xl bg-white/[0.045] p-2.5 text-xs text-muted-foreground">
                      Previous
                      <span className="mt-1 block text-sm font-medium text-foreground">
                        {exercise.previousPerformance
                          ? `${displayLoad(exercise.previousPerformance.weightKg, units).toFixed(1)} ${units === "imperial" ? "lb" : "kg"} × ${exercise.previousPerformance.repetitions}`
                          : "First recorded session"}
                      </span>
                    </p>
                    <p className="rounded-xl bg-white/[0.045] p-2.5 text-xs text-muted-foreground">
                      Suggested start
                      <span className="mt-1 block text-sm font-medium text-foreground">
                        {exercise.suggestedWeightKg === null
                          ? "Choose a load"
                          : `${displayLoad(exercise.suggestedWeightKg, units).toFixed(1)} ${units === "imperial" ? "lb" : "kg"}`}
                      </span>
                    </p>
                  </div>
                  <div className="overflow-hidden rounded-xl border border-border">
                    <div className="grid grid-cols-[28px_28px_minmax(0,1fr)_minmax(0,1fr)_42px_28px] gap-1.5 bg-white/[0.04] px-2.5 py-2 text-[10px] font-medium uppercase tracking-[0.1em] text-muted-foreground">
                      <span>Set</span>
                      <span>W</span>
                      <span>Load</span>
                      <span>Reps</span>
                      <span>RIR</span>
                      <span />
                    </div>
                    {exercise.setsLogged.map((set) => (
                      <div
                        className="grid grid-cols-[28px_28px_minmax(0,1fr)_minmax(0,1fr)_42px_28px] items-center gap-1.5 border-t border-border px-2.5 py-2"
                        key={set.id}
                      >
                        <button
                          className={
                            "grid size-7 place-items-center rounded-lg text-xs " +
                            (set.completed
                              ? "bg-emerald-400/15 text-emerald-300"
                              : "bg-white/[0.06] text-muted-foreground")
                          }
                          onClick={() =>
                            updateSet(exercise.id, set.id, {
                              completed: !set.completed,
                            })
                          }
                          type="button"
                        >
                          {set.completed ? (
                            <Check className="size-3.5" />
                          ) : (
                            set.setNumber
                          )}
                        </button>
                        <button
                          aria-label={
                            set.isWarmup ? "Mark as working set" : "Mark as warm-up set"
                          }
                          className={
                            "grid size-7 place-items-center rounded-lg text-[10px] font-medium " +
                            (set.isWarmup
                              ? "bg-amber-300/15 text-amber-100"
                              : "bg-white/[0.06] text-muted-foreground")
                          }
                          onClick={() =>
                            updateSet(exercise.id, set.id, {
                              isWarmup: !set.isWarmup,
                            })
                          }
                          type="button"
                        >
                          W
                        </button>
                        <div className="flex min-w-0">
                          <button
                            aria-label="Decrease load"
                            className="grid size-8 shrink-0 place-items-center rounded-l-lg border border-border bg-white/[0.04] text-muted-foreground"
                            onClick={() =>
                              updateSet(exercise.id, set.id, {
                                weightKg: Math.max(
                                  0,
                                  (set.weightKg ?? 0) - exercise.loadIncrementKg,
                                ),
                              })
                            }
                            type="button"
                          >
                            <Minus className="size-3" />
                          </button>
                          <input
                            aria-label={`Load for set ${set.setNumber}`}
                            className="h-8 w-full min-w-0 border-y border-border bg-black/20 px-1 text-center text-sm outline-none focus:border-white/35"
                            inputMode="decimal"
                            onChange={(event) =>
                              updateSet(exercise.id, set.id, {
                                weightKg:
                                  event.target.value === ""
                                    ? null
                                    : Math.min(
                                        1_000,
                                        Math.max(
                                          0,
                                          storageLoad(
                                            Number(event.target.value),
                                            units,
                                          ),
                                        ),
                                      ),
                              })
                            }
                            step="0.5"
                            type="number"
                            value={
                              set.weightKg === null
                                ? ""
                                : displayLoad(set.weightKg, units)
                            }
                          />
                          <button
                            aria-label="Increase load"
                            className="grid size-8 shrink-0 place-items-center rounded-r-lg border border-border bg-white/[0.04] text-muted-foreground"
                            onClick={() =>
                              updateSet(exercise.id, set.id, {
                                weightKg: Math.min(
                                  1_000,
                                  (set.weightKg ?? 0) + exercise.loadIncrementKg,
                                ),
                              })
                            }
                            type="button"
                          >
                            <Plus className="size-3" />
                          </button>
                        </div>
                        <input
                          aria-label={`Repetitions for set ${set.setNumber}`}
                          className="h-8 min-w-0 rounded-lg border border-border bg-black/20 px-1 text-center text-sm outline-none focus:border-white/35"
                          inputMode="numeric"
                          min="0"
                          onChange={(event) =>
                            updateSet(exercise.id, set.id, {
                              repetitions:
                                event.target.value === ""
                                  ? null
                                  : Math.min(
                                      100,
                                      Math.max(0, Number(event.target.value)),
                                    ),
                            })
                          }
                          type="number"
                          value={set.repetitions ?? ""}
                        />
                        <input
                          aria-label={`RIR for set ${set.setNumber}`}
                          className="h-8 min-w-0 rounded-lg border border-border bg-black/20 px-1 text-center text-sm outline-none focus:border-white/35"
                          inputMode="decimal"
                          max="10"
                          min="0"
                          onChange={(event) =>
                            updateSet(exercise.id, set.id, {
                              rir:
                                event.target.value === ""
                                  ? null
                                  : Number(event.target.value),
                            })
                          }
                          step="0.5"
                          type="number"
                          value={set.rir ?? ""}
                        />
                        <button
                          aria-label="Delete set"
                          className="grid size-8 place-items-center rounded-lg text-muted-foreground hover:bg-white/[0.06]"
                          onClick={() => deleteSet(exercise.id, set.id)}
                          type="button"
                        >
                          <X className="size-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                  <button
                    className="mt-2 inline-flex h-10 items-center rounded-xl px-3 text-xs text-muted-foreground hover:bg-white/[0.06]"
                    onClick={() => addSet(exercise.id)}
                    type="button"
                  >
                    <Plus className="mr-1 size-3.5" />
                    Add set
                  </button>
                </div>
              ) : null}
            </section>
          );
        })}

        <label className="block rounded-2xl border border-border bg-card p-3">
          <span className="text-xs font-medium text-muted-foreground">
            Workout notes
          </span>
          <textarea
            className="mt-2 min-h-20 w-full resize-none bg-transparent text-sm outline-none placeholder:text-muted-foreground"
            onChange={(event) => active.setNote(event.target.value)}
            placeholder="Anything useful to remember next time?"
            value={workout.note}
          />
        </label>
        {confirmFinish ? (
          <section className="rounded-2xl border border-amber-300/25 bg-amber-300/[0.06] p-4">
            <p className="text-sm font-medium text-amber-100">
              You still have {summary.incompleteExercises} exercise
              {summary.incompleteExercises === 1 ? "" : "s"} incomplete.
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              You can return to the workout or finish with the work you completed.
            </p>
            <div className="mt-3 flex gap-2">
              <Button
                onClick={() => setConfirmFinish(false)}
                type="button"
                variant="ghost"
              >
                Continue workout
              </Button>
              <Button onClick={finish} type="button">
                Finish anyway
              </Button>
            </div>
          </section>
        ) : null}
        {notice ? (
          <p className="rounded-xl bg-emerald-400/10 p-3 text-sm text-emerald-100">
            {notice}
          </p>
        ) : null}
        <Button className="h-12 w-full" onClick={finish} type="button">
          <Check className="mr-2 size-4" />
          Finish workout
        </Button>
      </div>
    </main>
  );
}
