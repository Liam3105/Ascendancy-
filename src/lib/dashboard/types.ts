export type DashboardUnits = "metric" | "imperial";

export type MissionMetricId = "workout" | "calories" | "protein" | "steps" | "water";

export type MissionState = "complete" | "in_progress" | "not_started";

export interface WeightPoint {
  date: string;
  label: string;
  weight: number;
  rollingAverage: number | null;
}

export interface GoalSummary {
  name: string;
  direction: "loss" | "gain" | "maintenance";
  currentWeightKg: number;
  startingWeightKg: number;
  targetWeightKg: number;
  totalChangeKg: number;
  remainingKg: number;
  progress: number;
  targetDate: string | null;
  daysRemaining: number | null;
}

export interface WeightTrendSummary {
  latestWeightKg: number | null;
  latestDate: string | null;
  changeSincePreviousKg: number | null;
  sevenDayAverageKg: number | null;
  previousSevenDayAverageKg: number | null;
  averageChangeKg: number | null;
  points: WeightPoint[];
}

export interface MissionMetric {
  id: MissionMetricId;
  label: string;
  detail: string;
  current: number;
  target: number;
  unit?: string;
  state: MissionState;
}

export interface DailyMission {
  workoutName: string;
  items: MissionMetric[];
}

export interface ScoreBreakdownItem {
  id: MissionMetricId | "weight";
  label: string;
  points: number;
  awarded: number;
  complete: boolean;
}

export interface AscendancyScoreResult {
  score: number;
  status: string;
  breakdown: ScoreBreakdownItem[];
}

export interface DailyInsightResult {
  title: string;
  body: string;
  tone: "positive" | "neutral";
}

export interface DashboardData {
  firstName: string | null;
  units: DashboardUnits;
  goal: GoalSummary | null;
  trend: WeightTrendSummary;
  mission: DailyMission;
  score: AscendancyScoreResult;
  insight: DailyInsightResult;
  isDemo: boolean;
}
