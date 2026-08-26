import type {
  ExerciseHistory,
  ExerciseHistoryPoint,
  PreviousPerformance,
} from "@/lib/training/types";

export interface CompletedSetRecord {
  sessionId: string;
  sessionDate: string;
  blockNumber: number;
  exerciseId: string;
  exerciseName: string;
  loadKg: number | null;
  repetitions: number | null;
  rir: number | null;
  isWarmup: boolean;
  completed: boolean;
}

interface SessionExerciseRecord extends ExerciseHistoryPoint {
  sessionId: string;
  blockNumber: number;
  rir: number | null;
}

function completeWorkingSets(records: CompletedSetRecord[]) {
  return records.filter((record) => record.completed && !record.isWarmup);
}

function toSessionRecords(records: CompletedSetRecord[]): SessionExerciseRecord[] {
  const bySession = new Map<string, CompletedSetRecord[]>();
  completeWorkingSets(records).forEach((record) => {
    const current = bySession.get(record.sessionId) ?? [];
    current.push(record);
    bySession.set(record.sessionId, current);
  });

  return [...bySession.entries()]
    .map(([sessionId, sets]) => {
      const bestWeightKg = Math.max(...sets.map((set) => set.loadKg ?? 0));
      const bestRepetitions = Math.max(
        ...sets
          .filter((set) => (set.loadKg ?? 0) === bestWeightKg)
          .map((set) => set.repetitions ?? 0),
      );
      const rirs = sets
        .map((set) => set.rir)
        .filter((rir): rir is number => rir !== null);
      return {
        sessionId,
        date: sets[0].sessionDate,
        blockNumber: sets[0].blockNumber,
        volumeKg: sets.reduce(
          (total, set) => total + (set.loadKg ?? 0) * (set.repetitions ?? 0),
          0,
        ),
        bestWeightKg,
        bestRepetitions,
        rir: rirs.length
          ? rirs.reduce((total, rir) => total + rir, 0) / rirs.length
          : null,
      };
    })
    .sort((left, right) => left.date.localeCompare(right.date));
}

export function buildExerciseHistory(records: CompletedSetRecord[]): ExerciseHistory[] {
  const byExercise = new Map<string, CompletedSetRecord[]>();
  completeWorkingSets(records).forEach((record) => {
    const current = byExercise.get(record.exerciseId) ?? [];
    current.push(record);
    byExercise.set(record.exerciseId, current);
  });

  return [...byExercise.entries()]
    .map(([exerciseId, exerciseRecords]) => {
      const sessions = toSessionRecords(exerciseRecords);
      const latest = sessions.at(-1);
      if (!latest) return null;
      return {
        exerciseId,
        exerciseName: exerciseRecords[0].exerciseName,
        bestWeightKg: Math.max(...sessions.map((session) => session.bestWeightKg)),
        bestRepetitions: Math.max(
          ...sessions.map((session) => session.bestRepetitions),
        ),
        bestVolumeKg: Math.max(...sessions.map((session) => session.volumeKg)),
        recentVolumeKg: latest.volumeKg,
        programmeBlocks: [
          ...new Set(sessions.map((session) => `Block ${session.blockNumber}`)),
        ],
        sessions: sessions.map((session) => ({
          date: session.date,
          volumeKg: session.volumeKg,
          bestWeightKg: session.bestWeightKg,
          bestRepetitions: session.bestRepetitions,
        })),
      } satisfies ExerciseHistory;
    })
    .filter((history): history is ExerciseHistory => history !== null)
    .sort((left, right) => left.exerciseName.localeCompare(right.exerciseName));
}

export function previousPerformanceByExercise(
  records: CompletedSetRecord[],
): Map<string, PreviousPerformance> {
  const history = buildExerciseHistory(records);
  return new Map(
    history.map((exercise) => {
      const latest = exercise.sessions.at(-1)!;
      const sourceSets = completeWorkingSets(records).filter(
        (record) =>
          record.exerciseId === exercise.exerciseId &&
          record.sessionDate === latest.date,
      );
      const rirs = sourceSets
        .map((record) => record.rir)
        .filter((rir): rir is number => rir !== null);
      return [
        exercise.exerciseId,
        {
          weightKg: latest.bestWeightKg,
          repetitions: latest.bestRepetitions,
          rir: rirs.length
            ? rirs.reduce((total, rir) => total + rir, 0) / rirs.length
            : null,
          volumeKg: latest.volumeKg,
        },
      ];
    }),
  );
}

export function volumeBySession(records: CompletedSetRecord[]) {
  return new Map(
    toSessionRecords(records).map((session) => [session.sessionId, session.volumeKg]),
  );
}
