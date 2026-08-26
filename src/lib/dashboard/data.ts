import { calculateAscendancyScore } from "@/lib/dashboard/score";
import { createDailyInsight } from "@/lib/dashboard/insight";
import type {
  DashboardData,
  DashboardUnits,
  GoalSummary,
  MissionMetric,
  WeightPoint,
  WeightTrendSummary,
} from "@/lib/dashboard/types";
import type { Database } from "@/types/database";

type Profile = Pick<
  Database["public"]["Tables"]["profiles"]["Row"],
  "display_name" | "unit_preference"
>;
type Goal = Pick<
  Database["public"]["Tables"]["goals"]["Row"],
  | "id"
  | "goal_type"
  | "starting_weight_kg"
  | "target_weight_kg"
  | "target_date"
  | "is_active"
>;
type WeightLog = Pick<
  Database["public"]["Tables"]["weight_logs"]["Row"],
  "id" | "logged_on" | "weight_kg"
>;
type NutritionLog = Pick<
  Database["public"]["Tables"]["nutrition_logs"]["Row"],
  "id" | "logged_at" | "calories" | "protein_g"
>;
type Workout = Pick<
  Database["public"]["Tables"]["workouts"]["Row"],
  "id" | "title" | "is_archived"
>;
type WorkoutSession = Pick<
  Database["public"]["Tables"]["workout_sessions"]["Row"],
  "id" | "workout_id" | "performed_at"
>;

export interface DashboardRecords {
  profile: Profile | null;
  goals: Goal[];
  weightLogs: WeightLog[];
  nutritionLogs: NutritionLog[];
  workouts: Workout[];
  workoutSessions: WorkoutSession[];
}

export function createEmptyDashboardRecords(): DashboardRecords {
  return {
    profile: null,
    goals: [],
    weightLogs: [],
    nutritionLogs: [],
    workouts: [],
    workoutSessions: [],
  };
}

const KG_PER_LB = 0.45359237;
const DAY_IN_MS = 86_400_000;

export function weightForDisplay(weightKg: number, units: DashboardUnits) {
  return units === "imperial" ? weightKg / KG_PER_LB : weightKg;
}

export function weightFromDisplay(weight: number, units: DashboardUnits) {
  return units === "imperial" ? weight * KG_PER_LB : weight;
}

export function formatWeight(weightKg: number, units: DashboardUnits, digits = 1) {
  return `${weightForDisplay(weightKg, units).toFixed(digits)} ${units === "imperial" ? "lb" : "kg"}`;
}

export function dateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function dateFromKey(value: string) {
  return new Date(`${value.slice(0, 10)}T12:00:00`);
}

function addDays(date: Date, days: number) {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

function round(value: number, digits = 2) {
  const multiplier = 10 ** digits;
  return Math.round(value * multiplier) / multiplier;
}

function average(values: number[]) {
  if (!values.length) return null;
  return values.reduce((total, value) => total + value, 0) / values.length;
}

function formatChartDate(value: string) {
  return new Intl.DateTimeFormat("en-GB", { month: "short", day: "numeric" }).format(
    dateFromKey(value),
  );
}

function getFirstName(displayName: string | null | undefined) {
  return displayName?.trim().split(/\s+/)[0] || null;
}

function buildWeightTrend(
  weightLogs: WeightLog[],
  referenceDate: Date,
): WeightTrendSummary {
  const logs = [...weightLogs].sort(
    (left, right) =>
      dateFromKey(left.logged_on).getTime() - dateFromKey(right.logged_on).getTime(),
  );
  const points: WeightPoint[] = logs.map((log, index) => {
    const pointDate = dateFromKey(log.logged_on);
    const windowStart = pointDate.getTime() - 6 * DAY_IN_MS;
    const values = logs
      .slice(0, index + 1)
      .filter((item) => dateFromKey(item.logged_on).getTime() >= windowStart)
      .map((item) => item.weight_kg);

    return {
      date: dateKey(pointDate),
      label: formatChartDate(log.logged_on),
      weight: round(log.weight_kg),
      rollingAverage: round(average(values) ?? log.weight_kg),
    };
  });
  const latest = logs.at(-1) ?? null;
  const previous = logs.at(-2) ?? null;
  const todayStart = new Date(
    referenceDate.getFullYear(),
    referenceDate.getMonth(),
    referenceDate.getDate(),
  );
  const sevenDaysAgo = addDays(todayStart, -6).getTime();
  const fourteenDaysAgo = addDays(todayStart, -13).getTime();
  const previousWindowEnd = addDays(todayStart, -7).getTime();
  const currentWeek = logs
    .filter((log) => dateFromKey(log.logged_on).getTime() >= sevenDaysAgo)
    .map((log) => log.weight_kg);
  const previousWeek = logs
    .filter((log) => {
      const timestamp = dateFromKey(log.logged_on).getTime();
      return timestamp >= fourteenDaysAgo && timestamp <= previousWindowEnd;
    })
    .map((log) => log.weight_kg);
  const sevenDayAverage = average(currentWeek);
  const previousSevenDayAverage = average(previousWeek);

  return {
    latestWeightKg: latest?.weight_kg ?? null,
    latestDate: latest?.logged_on ?? null,
    changeSincePreviousKg:
      latest && previous ? round(latest.weight_kg - previous.weight_kg) : null,
    sevenDayAverageKg: sevenDayAverage === null ? null : round(sevenDayAverage),
    previousSevenDayAverageKg:
      previousSevenDayAverage === null ? null : round(previousSevenDayAverage),
    averageChangeKg:
      sevenDayAverage === null || previousSevenDayAverage === null
        ? null
        : round(sevenDayAverage - previousSevenDayAverage),
    points,
  };
}

function buildGoalSummary(
  goals: Goal[],
  trend: WeightTrendSummary,
  referenceDate: Date,
  units: DashboardUnits,
): GoalSummary | null {
  const goal = goals.find((item) => item.is_active) ?? goals[0];
  if (!goal?.starting_weight_kg || !goal.target_weight_kg || !trend.latestWeightKg)
    return null;

  const startingWeightKg = goal.starting_weight_kg;
  const targetWeightKg = goal.target_weight_kg;
  const currentWeightKg = trend.latestWeightKg;
  const rawDistance = targetWeightKg - startingWeightKg;
  const direction = rawDistance < 0 ? "loss" : rawDistance > 0 ? "gain" : "maintenance";
  const progress =
    rawDistance === 0
      ? 100
      : Math.max(
          0,
          Math.min(100, ((currentWeightKg - startingWeightKg) / rawDistance) * 100),
        );
  const totalChangeKg = Math.abs(currentWeightKg - startingWeightKg);
  const remainingKg = Math.abs(targetWeightKg - currentWeightKg);
  const targetDate = goal.target_date;
  const daysRemaining = targetDate
    ? Math.max(
        0,
        Math.ceil(
          (dateFromKey(targetDate).getTime() - referenceDate.getTime()) / DAY_IN_MS,
        ),
      )
    : null;

  return {
    name: `Project ${Math.round(weightForDisplay(targetWeightKg, units))}`,
    direction,
    currentWeightKg,
    startingWeightKg,
    targetWeightKg,
    totalChangeKg: round(totalChangeKg),
    remainingKg: round(remainingKg),
    progress: round(progress, 0),
    targetDate,
    daysRemaining,
  };
}

function getMissionState(current: number, target: number) {
  if (current >= target) return "complete" as const;
  if (current > 0) return "in_progress" as const;
  return "not_started" as const;
}

function buildMission(
  records: DashboardRecords,
  referenceDate: Date,
  hasDemoDefaults: boolean,
): { items: MissionMetric[]; workoutName: string; weightLogged: boolean } {
  const today = dateKey(referenceDate);
  const todayNutrition = records.nutritionLogs.filter(
    (log) => log.logged_at.slice(0, 10) === today,
  );
  const hasNutrition = todayNutrition.length > 0;
  const calories = hasNutrition
    ? todayNutrition.reduce((total, log) => total + (log.calories ?? 0), 0)
    : hasDemoDefaults
      ? 1_820
      : 0;
  const protein = hasNutrition
    ? todayNutrition.reduce((total, log) => total + (log.protein_g ?? 0), 0)
    : hasDemoDefaults
      ? 146
      : 0;
  const activeWorkout =
    records.workouts.find((workout) => !workout.is_archived) ?? null;
  const workoutName =
    activeWorkout?.title ?? (hasDemoDefaults ? "Upper A" : "No workout planned");
  const workoutCompleted = records.workoutSessions.some(
    (session) => session.performed_at.slice(0, 10) === today,
  );
  const steps = hasDemoDefaults ? 7_240 : 0;
  const water = hasDemoDefaults ? 2.1 : 0;
  const workoutCurrent = workoutCompleted ? 1 : 0;

  return {
    workoutName,
    weightLogged: records.weightLogs.some(
      (log) => log.logged_on.slice(0, 10) === today,
    ),
    items: [
      {
        id: "workout",
        label: workoutName,
        detail: workoutCompleted ? "Complete" : "Not started",
        current: workoutCurrent,
        target: 1,
        state: getMissionState(workoutCurrent, 1),
      },
      {
        id: "calories",
        label: "Calories",
        detail: `${Math.round(calories).toLocaleString()} / 2,400 kcal`,
        current: calories,
        target: 2_400,
        unit: "kcal",
        state: getMissionState(calories, 2_400),
      },
      {
        id: "protein",
        label: "Protein",
        detail: `${Math.round(protein)} / 200 g`,
        current: protein,
        target: 200,
        unit: "g",
        state: getMissionState(protein, 200),
      },
      {
        id: "steps",
        label: "Steps",
        detail: `${Math.round(steps).toLocaleString()} / 10,000`,
        current: steps,
        target: 10_000,
        state: getMissionState(steps, 10_000),
      },
      {
        id: "water",
        label: "Water",
        detail: `${water.toFixed(1)} / 3.5 L`,
        current: water,
        target: 3.5,
        unit: "L",
        state: getMissionState(water, 3.5),
      },
    ],
  };
}

export function buildDashboardData(
  records: DashboardRecords,
  referenceDate: Date,
  options: { isDemo?: boolean } = {},
): DashboardData {
  const isDemo = options.isDemo ?? false;
  const units = records.profile?.unit_preference ?? "imperial";
  const trend = buildWeightTrend(records.weightLogs, referenceDate);
  const goal = buildGoalSummary(records.goals, trend, referenceDate, units);
  const missionState = buildMission(records, referenceDate, isDemo);
  const calories = missionState.items.find((item) => item.id === "calories");
  const protein = missionState.items.find((item) => item.id === "protein");
  const workout = missionState.items.find((item) => item.id === "workout");
  const steps = missionState.items.find((item) => item.id === "steps");
  const water = missionState.items.find((item) => item.id === "water");
  const score = calculateAscendancyScore({
    weightLogged: missionState.weightLogged,
    calories: { current: calories?.current ?? 0, target: calories?.target ?? 2_400 },
    protein: { current: protein?.current ?? 0, target: protein?.target ?? 200 },
    workoutCompleted: workout?.state === "complete",
    steps: { current: steps?.current ?? 0, target: steps?.target ?? 10_000 },
    water: { current: water?.current ?? 0, target: water?.target ?? 3.5 },
  });
  const mission = { workoutName: missionState.workoutName, items: missionState.items };

  return {
    firstName: getFirstName(records.profile?.display_name),
    units,
    goal,
    trend,
    mission,
    score,
    insight: createDailyInsight({ trend, mission }),
    isDemo,
  };
}

export function createDemoDashboardRecords(referenceDate: Date): DashboardRecords {
  const weightLogs: WeightLog[] = Array.from({ length: 21 }, (_, index) => {
    const offset = index - 20;
    const weight = 131.8 + Math.abs(offset) * 0.075 + (index % 4 === 0 ? 0.22 : 0);
    return {
      id: `demo-weight-${index}`,
      logged_on: dateKey(addDays(referenceDate, offset)),
      weight_kg: round(weight),
    };
  });
  const today = dateKey(referenceDate);

  return {
    profile: null,
    goals: [
      {
        id: "demo-goal",
        goal_type: "weight_loss",
        starting_weight_kg: 136.1,
        target_weight_kg: 86.2,
        target_date: dateKey(addDays(referenceDate, 210)),
        is_active: true,
      },
    ],
    weightLogs,
    nutritionLogs: [
      {
        id: "demo-nutrition",
        logged_at: `${today}T12:00:00`,
        calories: 1_820,
        protein_g: 146,
      },
    ],
    workouts: [{ id: "demo-workout", title: "Upper A", is_archived: false }],
    workoutSessions: [],
  };
}

export function createDemoDashboardData(referenceDate: Date): DashboardData {
  return buildDashboardData(createDemoDashboardRecords(referenceDate), referenceDate, {
    isDemo: true,
  });
}

export function isDevelopmentDashboardDemoEnabled() {
  return (
    process.env.NODE_ENV === "development" &&
    process.env.NEXT_PUBLIC_ENABLE_DASHBOARD_DEMO === "true"
  );
}
