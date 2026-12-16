export type MealType = 'breakfast' | 'lunch' | 'snack' | 'dinner';

export type MeasurementType = 'raw' | 'cooked';

export type FoodSourceType = 'standard_reference' | 'estimated' | 'package_label' | 'user_custom';

export type GroceryCategory =
  | 'Vegetables'
  | 'Fruits'
  | 'Dairy'
  | 'Pulses and legumes'
  | 'Grains and flour'
  | 'Protein sources'
  | 'Nuts and seeds'
  | 'Other';

export const GROCERY_CATEGORIES: GroceryCategory[] = [
  'Vegetables',
  'Fruits',
  'Dairy',
  'Pulses and legumes',
  'Grains and flour',
  'Protein sources',
  'Nuts and seeds',
  'Other',
];

export type MealPlanMode = 'same_every_day' | 'custom_days';

export type WorkoutCategory =
  | 'Strength training'
  | 'Walking'
  | 'Cardio'
  | 'Core workouts'
  | 'Mobility'
  | 'Rest days';

export type ActivityLevel =
  | 'sedentary'
  | 'light'
  | 'moderate'
  | 'active'
  | 'very_active';

export type DietaryPreference =
  | 'vegetarian'
  | 'eggetarian'
  | 'vegan'
  | 'jain_vegetarian'
  | 'custom';

export interface MacroValues {
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fibre_g: number;
  sugar_g?: number | null;
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: 'owner' | 'member';
  is_active: boolean;
  created_at: string;
}

export interface UserProfile {
  user_id: string;
  age: number | null;
  height_cm: number | null;
  current_weight_kg: number | null;
  goal_weight_kg: number | null;
  activity_level: ActivityLevel;
  dietary_preference: DietaryPreference;
  food_exclusions: string[];
  updated_at: string;
}

export interface UserSettings {
  user_id: string;
  calorie_target: number;
  protein_target_g: number;
  carbs_target_g: number;
  fat_target_g: number;
  fibre_target_g: number;
  water_target_ml: number;
  step_target: number;
  weight_unit: 'kg' | 'lb';
  measurement_unit: 'cm' | 'in';
  volume_unit: 'ml' | 'oz';
  updated_at: string;
}

export interface FoodItem {
  id: string;
  kind: 'standard' | 'custom';
  name: string;
  brand_or_label?: string | null;
  category: string;
  grocery_category: GroceryCategory;
  measurement_type: MeasurementType;
  reference_grams: number;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fibre_g: number;
  sugar_g: number | null;
  is_estimated: boolean;
  source_type: FoodSourceType;
  dietary_tags: string[];
  notes?: string | null;
  is_favorite: boolean;
}

export interface FoodLogEntry {
  id: string;
  user_id: string;
  log_date: string;
  meal_type: MealType;
  food_id: string | null;
  custom_food_id: string | null;
  food_name: string;
  quantity_g: number;
  measurement_type: MeasurementType;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fibre_g: number;
  sugar_g: number | null;
  is_estimated: boolean;
  source_type: FoodSourceType;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface MealTemplateItem {
  id: string;
  template_id: string;
  food_id: string | null;
  custom_food_id: string | null;
  food_name: string;
  grocery_category: GroceryCategory;
  quantity_g: number;
  measurement_type: MeasurementType;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fibre_g: number;
  sugar_g: number | null;
  sort_order: number;
}

export interface MealTemplate {
  id: string;
  user_id: string;
  name: string;
  meal_type: MealType;
  cooking_instructions: string | null;
  notes: string | null;
  items: MealTemplateItem[];
  totals: MacroValues;
  created_at: string;
  updated_at: string;
}

export interface PlannedFoodItem {
  id: string;
  planned_meal_id: string;
  food_id: string | null;
  custom_food_id: string | null;
  food_name: string;
  grocery_category: GroceryCategory;
  quantity_g: number;
  measurement_type: MeasurementType;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fibre_g: number;
  sugar_g: number | null;
  is_estimated: boolean;
  sort_order: number;
}

export interface PlannedMeal {
  id: string;
  plan_id: string;
  day_of_week: number; // 0 = shared daily (Mode A), 1..7 = Monday..Sunday (Mode B)
  meal_type: MealType;
  meal_name: string;
  cooking_instructions: string | null;
  notes: string | null;
  sort_order: number;
  items: PlannedFoodItem[];
  totals: MacroValues;
}

export interface DayNutritionBreakdown {
  day_of_week: number;
  day_label: string;
  totals: MacroValues;
  meal_count: number;
}

export interface NutritionWarning {
  code: string;
  severity: 'info' | 'warning';
  message: string;
}

export interface ProteinSuggestion {
  food_id: string | null;
  name: string;
  quantity_g: number;
  measurement_type: MeasurementType;
  calories: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fibre_g: number;
  grocery_category: GroceryCategory;
  reason: string;
}

export interface WeeklyPlanSummary {
  average_daily: MacroValues;
  total_weekly: MacroValues;
  daily_breakdown: DayNutritionBreakdown[];
  warnings: NutritionWarning[];
  protein_suggestions: ProteinSuggestion[];
}

export interface WeeklyMealPlan {
  id: string;
  user_id: string;
  title: string;
  week_start_date: string;
  mode: MealPlanMode;
  notes: string | null;
  is_active: boolean;
  meals: PlannedMeal[];
  summary: WeeklyPlanSummary;
  created_at: string;
  updated_at: string;
}

export interface MealReplacementOption {
  id: string;
  source: 'preset' | 'template' | 'food';
  meal_name: string;
  meal_type: MealType;
  cooking_instructions: string | null;
  items: Array<{
    food_id: string | null;
    custom_food_id: string | null;
    food_name: string;
    grocery_category: GroceryCategory;
    quantity_g: number;
    measurement_type: MeasurementType;
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    fibre_g: number;
    sugar_g: number | null;
    is_estimated: boolean;
  }>;
  totals: MacroValues;
  description: string;
}

export interface GroceryItem {
  id: string;
  grocery_list_id: string;
  item_name: string;
  category: GroceryCategory;
  quantity_value: number;
  unit: string;
  is_purchased: boolean;
  is_manual: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export interface GroceryList {
  id: string;
  user_id: string;
  plan_id: string | null;
  title: string;
  week_start_date: string | null;
  items: GroceryItem[];
  created_at: string;
  updated_at: string;
}

export interface WaterLog {
  id: string;
  user_id: string;
  log_date: string;
  amount_ml: number;
  notes: string | null;
  logged_at: string;
  created_at: string;
}

export interface WeightLog {
  id: string;
  user_id: string;
  log_date: string;
  weight_kg: number;
  notes: string | null;
  created_at: string;
}

export interface BodyMeasurement {
  id: string;
  user_id: string;
  log_date: string;
  waist_cm: number | null;
  hip_cm: number | null;
  thigh_cm: number | null;
  arm_cm: number | null;
  notes: string | null;
  created_at: string;
}

export interface ExerciseLibraryItem {
  id: string;
  user_id: string | null;
  name: string;
  category: WorkoutCategory;
  muscle_group: string;
  default_sets: number | null;
  default_reps: number | null;
  default_duration_min: number | null;
  instructions: string | null;
  is_custom: boolean;
}

export interface WorkoutPlanExercise {
  id: string;
  workout_plan_id: string;
  exercise_id: string | null;
  exercise_name: string;
  muscle_group: string;
  sets: number | null;
  reps: number | null;
  weight_kg: number | null;
  duration_min: number | null;
  notes: string | null;
  sort_order: number;
}

export interface WorkoutPlan {
  id: string;
  user_id: string;
  title: string;
  day_of_week: number | null; // 1..7 or null if saved as template
  category: WorkoutCategory;
  notes: string | null;
  is_template: boolean;
  exercises: WorkoutPlanExercise[];
  created_at: string;
  updated_at: string;
}

export interface WorkoutExerciseLog {
  id: string;
  workout_log_id: string;
  exercise_id: string | null;
  exercise_name: string;
  muscle_group: string;
  sets: number | null;
  reps: number | null;
  weight_kg: number | null;
  duration_min: number | null;
  notes: string | null;
  log_date: string;
}

export interface WorkoutLog {
  id: string;
  user_id: string;
  log_date: string;
  workout_plan_id: string | null;
  title: string;
  category: WorkoutCategory;
  completed: boolean;
  duration_min: number | null;
  notes: string | null;
  exercises: WorkoutExerciseLog[];
  created_at: string;
  updated_at: string;
}

export interface StepLog {
  id: string;
  user_id: string;
  log_date: string;
  steps: number;
  walking_duration_min: number | null;
  distance_km: number | null;
  notes: string | null;
  created_at: string;
}

export interface Habit {
  id: string;
  user_id: string;
  title: string;
  category: string;
  description: string | null;
  is_active: boolean;
  sort_order: number;
  created_at: string;
}

export interface HabitWithStatus extends Habit {
  completed_today: boolean;
  current_streak: number;
  best_streak: number;
  weekly_completion_pct: number;
  recent_dates: Record<string, boolean>;
}

export function scaleMacros(
  perRef: MacroValues,
  referenceGrams: number,
  quantityGrams: number
): MacroValues {
  const safeRef = referenceGrams > 0 ? referenceGrams : 100;
  const factor = quantityGrams / safeRef;
  return {
    calories: Math.round(perRef.calories * factor * 10) / 10,
    protein_g: Math.round(perRef.protein_g * factor * 10) / 10,
    carbs_g: Math.round(perRef.carbs_g * factor * 10) / 10,
    fat_g: Math.round(perRef.fat_g * factor * 10) / 10,
    fibre_g: Math.round(perRef.fibre_g * factor * 10) / 10,
    sugar_g:
      perRef.sugar_g !== null && perRef.sugar_g !== undefined
        ? Math.round(perRef.sugar_g * factor * 10) / 10
        : null,
  };
}

export function sumMacros(items: MacroValues[]): MacroValues {
  return items.reduce<MacroValues>(
    (acc, item) => ({
      calories: Math.round((acc.calories + (Number(item.calories) || 0)) * 10) / 10,
      protein_g: Math.round((acc.protein_g + (Number(item.protein_g) || 0)) * 10) / 10,
      carbs_g: Math.round((acc.carbs_g + (Number(item.carbs_g) || 0)) * 10) / 10,
      fat_g: Math.round((acc.fat_g + (Number(item.fat_g) || 0)) * 10) / 10,
      fibre_g: Math.round((acc.fibre_g + (Number(item.fibre_g) || 0)) * 10) / 10,
      sugar_g:
        acc.sugar_g !== null || (item.sugar_g !== null && item.sugar_g !== undefined)
          ? Math.round(((acc.sugar_g || 0) + (Number(item.sugar_g) || 0)) * 10) / 10
          : null,
    }),
    { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fibre_g: 0, sugar_g: null }
  );
}
