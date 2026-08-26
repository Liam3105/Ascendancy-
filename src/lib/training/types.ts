export type ProgrammeStatus = "draft" | "planned" | "active" | "paused" | "completed";
export type BlockStatus = "planned" | "active" | "deload" | "review" | "completed";
export type TrainingPhase = "productive" | "deload" | "review";
export type ProgressionMethod =
  "double_progression" | "load_progression" | "rep_progression";
export type ProposalStatus = "draft" | "proposed" | "accepted" | "rejected" | "applied";
export type TrainingExperience = "beginner" | "intermediate" | "advanced";

export interface DeloadStrategy {
  setReductionPercent: number;
  loadReductionPercent: number;
  targetRir: number;
  guidance: string;
}

export interface ProgrammePreferences {
  experience: TrainingExperience;
  daysPerWeek: number;
  preferredDays: string[];
  maximumSessionMinutes: number;
  equipment: string[];
  preferredExercises: string[];
  excludedExercises: string[];
  priorityMuscles: string[];
  trainingStyle: string | null;
  constraints: string | null;
}

export interface ExercisePrescription {
  id: string;
  exerciseId: string;
  exerciseName: string;
  movementPattern: string;
  primaryMuscles: string[];
  sets: number;
  repMin: number;
  repMax: number;
  restSeconds: number;
  loadIncrementKg: number;
  targetRir: number;
  progressionMethod: ProgressionMethod;
  reasonForSelection: string;
}

export interface TrainingDayPlan {
  id: string;
  name: string;
  focus: string;
  estimatedMinutes: number;
  exercises: ExercisePrescription[];
}

export interface ProgrammeProposal {
  id: string;
  programmeName: string;
  primaryGoal: string;
  secondaryGoals: string[];
  daysPerWeek: number;
  blockLengthWeeks: number;
  deloadWeek: number;
  estimatedSessionMinutes: number;
  priorityMuscles: string[];
  preferences: ProgrammePreferences;
  trainingDays: TrainingDayPlan[];
  deloadStrategy: DeloadStrategy;
  rationale: string;
  generatedAt: string;
}

export interface TrainingSet {
  id: string;
  setNumber: number;
  isWarmup: boolean;
  weightKg: number | null;
  repetitions: number | null;
  rir: number | null;
  rpe: number | null;
  completed: boolean;
}

export interface PreviousPerformance {
  weightKg: number;
  repetitions: number;
  rir: number | null;
  volumeKg: number;
}

export interface ActiveExercise extends ExercisePrescription {
  previousPerformance: PreviousPerformance | null;
  suggestedWeightKg: number | null;
  setsLogged: TrainingSet[];
}

export interface ActiveWorkout {
  sessionId: string;
  trainingWeekId: string | null;
  trainingDay: TrainingDayPlan;
  exercises: ActiveExercise[];
  startedAt: string;
}

export interface SessionSummary {
  id: string;
  date: string;
  name: string;
  durationMinutes: number;
  volumeKg: number;
  completed: boolean;
}

export interface ExerciseHistoryPoint {
  date: string;
  volumeKg: number;
  bestWeightKg: number;
  bestRepetitions: number;
}

export interface ExerciseHistory {
  exerciseId: string;
  exerciseName: string;
  bestWeightKg: number;
  bestRepetitions: number;
  bestVolumeKg: number;
  recentVolumeKg: number;
  programmeBlocks: string[];
  sessions: ExerciseHistoryPoint[];
}

export interface BlockStatistics {
  plannedSessions: number;
  completedSessions: number;
  adherencePercent: number;
  productiveWeeksCompleted: number;
  productiveWeeksRemaining: number;
  totalVolumeKg: number;
  averageRir: number | null;
}

export interface TrainingDashboardData {
  programme: {
    id: string;
    name: string;
    primaryGoal: string;
    priorities: string[];
    status: ProgrammeStatus;
  } | null;
  block: {
    id: string;
    number: number;
    productiveWeeks: number;
    currentWeek: number;
    phase: TrainingPhase;
    startDate: string;
    plannedEndDate: string;
    deloadStrategy: DeloadStrategy;
  } | null;
  plannedSessionsThisWeek: number;
  completedSessionsThisWeek: number;
  today: TrainingDayPlan | null;
  nextWorkout: TrainingDayPlan | null;
  weekPlans: TrainingDayPlan[];
  recentSessions: SessionSummary[];
  activeWorkout: ActiveWorkout | null;
  exerciseHistory: ExerciseHistory[];
  statistics: BlockStatistics | null;
  isDemo: boolean;
}

export interface CoachMessage {
  id: string;
  role: "coach" | "user";
  content: string;
  createdAt: string;
}

export interface CoachConversationState {
  messages: CoachMessage[];
  collected: Partial<ProgrammePreferences> & {
    primaryGoal?: string;
    secondaryGoals?: string[];
  };
  proposal: ProgrammeProposal | null;
}

export interface ProgrammeChangeProposal {
  id: string;
  summary: string;
  reason: string;
  current: ProgrammeProposal;
  proposed: ProgrammeProposal;
  changes: Array<{ label: string; current: string; proposed: string }>;
}
