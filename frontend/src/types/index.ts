export * from '../../../shared/types';

import type {
  BodyMeasurement,
  FoodLogEntry,
  MealType,
  PlannedMeal,
  User,
  UserProfile,
  UserSettings,
  WeightLog,
  WorkoutLog,
  WorkoutPlan,
  HabitWithStatus,
} from '../../../shared/types';

export interface AuthBundleResponse {
  user: User;
  profile: UserProfile;
  settings: UserSettings;
}

export interface SetupStatusResponse {
  needsInitialSetup: boolean;
  publicRegistrationEnabled: boolean;
}

export interface DashboardResponse {
  date: string;
  user: User;
  targets: UserSettings;
  nutrition: {
    calories_consumed: number;
    calories_target: number;
    calories_remaining: number;
    protein_g: number;
    protein_target_g: number;
    carbs_g: number;
    carbs_target_g: number;
    fat_g: number;
    fat_target_g: number;
    fibre_g: number;
    fibre_target_g: number;
  };
  water: {
    total_ml: number;
    target_ml: number;
  };
  steps: {
    today_steps: number;
    target: number;
    walking_duration_min: number;
  };
  weight: {
    current_kg: number | null;
    goal_kg: number | null;
    current_week_avg_kg: number | null;
    previous_week_avg_kg: number | null;
    weekly_trend_delta_kg: number | null;
    chart: Array<{ date: string; weight_kg: number }>;
    weekly_averages: Array<{
      week_start: string;
      avg_weight_kg: number;
      entries_count: number;
    }>;
  };
  workouts: {
    planned_today: WorkoutPlan[];
    logged_today: WorkoutLog[];
    completed_count: number;
    planned_count: number;
  };
  habits: {
    completed_count: number;
    total_count: number;
    weekly_overall_pct: number;
    list: HabitWithStatus[];
  };
  today_meals: {
    logs: FoodLogEntry[];
    planned_vs_actual: PlannedVsActualData;
  };
  charts: {
    nutrition_7d: Array<{
      date: string;
      calories: number;
      protein_g: number;
      calorie_target: number;
      protein_target_g: number;
    }>;
  };
}

export interface PlannedVsActualData {
  active_plan: { id: string; title: string; mode: string } | null;
  planned_meals: Array<{
    id: string;
    meal_type: MealType;
    meal_name: string;
    cooking_instructions: string | null;
    notes: string | null;
    items: PlannedMeal['items'];
    totals: PlannedMeal['totals'];
  }>;
  planned_totals: PlannedMeal['totals'];
  actual_totals: PlannedMeal['totals'];
  slot_comparison: Array<{
    meal_type: MealType;
    actual: PlannedMeal['totals'];
    planned: PlannedMeal['totals'];
    logged_count: number;
    planned_count: number;
  }>;
}

export interface WeightOverviewResponse {
  weights: WeightLog[];
  measurements: BodyMeasurement[];
  current_weight_kg: number | null;
  goal_weight_kg: number | null;
  current_week_avg_kg: number | null;
  previous_week_avg_kg: number | null;
  weekly_trend_delta_kg: number | null;
  monthly_summary: {
    recent_30d_avg_kg: number | null;
    previous_30d_avg_kg: number | null;
    delta_kg: number | null;
  };
  weekly_averages: Array<{
    week_start: string;
    avg_weight_kg: number;
    entries_count: number;
  }>;
  measurement_comparison: {
    latest: BodyMeasurement | null;
    baseline: BodyMeasurement | null;
  };
}

export interface AnalyticsResponse {
  range: 'weekly' | 'monthly';
  start_date: string;
  end_date: string;
  targets: UserSettings;
  kpis: {
    avg_calories: number;
    avg_protein_g: number;
    avg_water_ml: number;
    avg_steps: number;
    workouts_completed: number;
    avg_habit_pct: number;
    current_week_avg_weight: number | null;
    previous_week_avg_weight: number | null;
    weekly_weight_delta: number | null;
  };
  daily_series: Array<{
    date: string;
    calories: number;
    calorie_target: number;
    planned_calories: number;
    protein_g: number;
    protein_target_g: number;
    planned_protein_g: number;
    water_ml: number;
    water_target_ml: number;
    steps: number;
    step_target: number;
    workout_completed: number;
    habit_completion_pct: number;
  }>;
  weight_trend: Array<{ date: string; weight_kg: number }>;
  weekly_weight_averages: Array<{
    week_start: string;
    avg_weight_kg: number;
    entries_count: number;
  }>;
  planned_vs_actual_days: Array<{
    date: string;
    planned_calories: number;
    actual_calories: number;
    planned_protein_g: number;
    actual_protein_g: number;
  }>;
}
