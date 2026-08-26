export type BrainMemoryCategory =
  | "training_preference"
  | "exercise_preference"
  | "exercise_dislike"
  | "schedule"
  | "equipment"
  | "coaching_preference"
  | "goal_context"
  | "nutrition_preference"
  | "lifestyle_context"
  | "recovery_context"
  | "milestone_context"
  | "other";

export type BrainMemorySource =
  | "onboarding"
  | "explicit_user_statement"
  | "programme_feedback"
  | "exercise_swap"
  | "block_review"
  | "coach_conversation"
  | "system_observation";

export type MemoryConfidence = "low" | "medium" | "high";
export type BrainGoalStatus = "active" | "paused" | "completed" | "archived";
export type BrainGoalType =
  | "body_weight"
  | "body_composition"
  | "training_consistency"
  | "strength"
  | "endurance"
  | "performance"
  | "nutrition"
  | "lifestyle"
  | "custom";
export type TimelineEventType =
  | "joined_ascendancy"
  | "onboarding_completed"
  | "first_weigh_in"
  | "first_workout"
  | "programme_activated"
  | "training_block_completed"
  | "deload_completed"
  | "programme_accepted"
  | "weight_milestone"
  | "personal_record"
  | "goal_changed"
  | "goal_achieved"
  | "progress_photo_milestone"
  | "consistency_milestone";
export type TimelineSignificance = "low" | "normal" | "high" | "major";
export type RecommendationType =
  | "log_weight"
  | "complete_workout"
  | "protein_target"
  | "rest_day"
  | "block_review"
  | "deload"
  | "weight_trend"
  | "insufficient_data";
export type RecommendationPriority = "low" | "medium" | "high";
export type CoachingTask =
  | "general"
  | "programme_generation"
  | "nutrition_coaching"
  | "exercise_swap"
  | "weekly_review";

export interface BrainMemory {
  id: string;
  userId: string;
  category: BrainMemoryCategory;
  key: string;
  value: Record<string, unknown>;
  source: BrainMemorySource;
  confidence: MemoryConfidence;
  importance: number;
  createdAt: string;
  updatedAt: string;
  lastConfirmedAt: string | null;
  expiresAt: string | null;
  userEditable: boolean;
  archivedAt: string | null;
}

export interface BrainGoal {
  id: string;
  userId: string;
  type: BrainGoalType;
  title: string;
  description: string | null;
  targetValue: number | null;
  targetUnit: string | null;
  targetDate: string | null;
  startDate: string;
  completedDate: string | null;
  status: BrainGoalStatus;
  isPrimary: boolean;
  source: string | null;
}

export interface TimelineEvent {
  id: string;
  userId: string;
  type: TimelineEventType;
  occurredAt: string;
  title: string;
  description: string | null;
  associatedEntityId: string | null;
  metadata: Record<string, unknown>;
  significance: TimelineSignificance;
  mediaReference: string | null;
  visibleToUser: boolean;
  dedupeKey: string;
}

export interface BrainMilestone {
  id: string;
  userId: string;
  code: string;
  category: "weight" | "training" | "consistency" | "progress";
  title: string;
  detail: string | null;
  achievedAt: string;
  metadata: Record<string, unknown>;
}

export interface Recommendation {
  id: string;
  type: RecommendationType;
  priority: RecommendationPriority;
  title: string;
  reason: string;
  action: { label: string; href: string } | null;
  expiresAt: string;
  supportingReferences: string[];
}

export interface BrainInsight {
  id: string;
  category: "weight" | "training" | "nutrition" | "recovery" | "general";
  title: string;
  body: string;
  tone: "positive" | "neutral";
  supportingReferences: string[];
}

export interface WeightTrendContext {
  currentWeightKg: number | null;
  sevenDayAverageKg: number | null;
  previousSevenDayAverageKg: number | null;
  weeklyChangeKg: number | null;
  weightLoggedToday: boolean;
}

export interface TrainingContext {
  programmeName: string | null;
  programmeGoal: string | null;
  blockNumber: number | null;
  weekNumber: number | null;
  phase: "productive" | "deload" | "review" | null;
  plannedSessions: number;
  completedSessions: number;
  adherencePercent: number | null;
  totalVolumeKg: number;
  averageRir: number | null;
  availability: string[];
  preferredExercises: string[];
  excludedExercises: string[];
  priorityMuscles: string[];
}

export interface NutritionContext {
  calorieTarget: number | null;
  proteinTargetG: number | null;
  averageCalories: number | null;
  averageProteinG: number | null;
  proteinTargetDays: number;
}

export interface RecoveryContext {
  averageSleepHours: number | null;
  previousAverageSleepHours: number | null;
  averageEnergy: number | null;
}

export interface UserContext {
  userId: string;
  firstName: string | null;
  age: number | null;
  profile: {
    unitPreference: "metric" | "imperial";
    activityLevel: string | null;
    onboardingCompleted: boolean;
  } | null;
  primaryGoal: BrainGoal | null;
  secondaryGoals: BrainGoal[];
  weight: WeightTrendContext;
  training: TrainingContext;
  nutrition: NutritionContext;
  recovery: RecoveryContext;
  memories: BrainMemory[];
  milestones: BrainMilestone[];
  timeline: TimelineEvent[];
}

export interface CoachContext {
  task: CoachingTask;
  member: {
    firstName: string | null;
    age: number | null;
    primaryGoal: Pick<
      BrainGoal,
      "title" | "type" | "targetValue" | "targetUnit" | "targetDate"
    > | null;
    secondaryGoals: string[];
  };
  training: TrainingContext;
  nutrition: NutritionContext;
  progress: {
    weight: WeightTrendContext;
    milestones: Array<Pick<BrainMilestone, "code" | "title" | "achievedAt">>;
  };
  recovery: RecoveryContext;
  memories: Array<
    Pick<BrainMemory, "category" | "key" | "value" | "confidence" | "source">
  >;
  recentTimeline: Array<Pick<TimelineEvent, "type" | "title" | "occurredAt">>;
}

export interface WeeklySnapshot {
  weekStart: string;
  weekEnd: string;
  startingWeightKg: number | null;
  endingWeightKg: number | null;
  averageWeightKg: number | null;
  weightTrendKg: number | null;
  plannedWorkouts: number;
  completedWorkouts: number;
  workoutAdherencePercent: number | null;
  personalRecords: number;
  totalTrainingVolumeKg: number;
  averageCalories: number | null;
  averageProteinG: number | null;
  averageSteps: number | null;
  averageSleepHours: number | null;
  averageWaterLitres: number | null;
  progressPhotoReferences: Array<{
    id: string;
    capturedOn: string;
    type: string | null;
  }>;
  majorWins: string[];
  recommendations: Recommendation[];
}

export interface LongTermSummary {
  period: "four_weeks" | "twelve_weeks" | "current_block" | "year" | "lifetime";
  startDate: string | null;
  endDate: string;
  completedWorkouts: number;
  trainingVolumeKg: number;
  weightChangeKg: number | null;
  averageProteinG: number | null;
  averageSleepHours: number | null;
}
