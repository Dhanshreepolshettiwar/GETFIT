-- MyFit – Personal Wellness Tracker: Initial PostgreSQL Schema

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'owner' CHECK (role IN ('owner', 'member')),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions(expires_at);

CREATE TABLE IF NOT EXISTS app_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_profiles (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  age INTEGER CHECK (age IS NULL OR (age >= 13 AND age <= 120)),
  height_cm NUMERIC(5,1) CHECK (height_cm IS NULL OR (height_cm >= 80 AND height_cm <= 250)),
  current_weight_kg NUMERIC(5,2) CHECK (current_weight_kg IS NULL OR (current_weight_kg >= 20 AND current_weight_kg <= 350)),
  goal_weight_kg NUMERIC(5,2) CHECK (goal_weight_kg IS NULL OR (goal_weight_kg >= 20 AND goal_weight_kg <= 350)),
  activity_level TEXT NOT NULL DEFAULT 'moderate' CHECK (activity_level IN ('sedentary', 'light', 'moderate', 'active', 'very_active')),
  dietary_preference TEXT NOT NULL DEFAULT 'vegetarian' CHECK (dietary_preference IN ('vegetarian', 'eggetarian', 'vegan', 'jain_vegetarian', 'custom')),
  food_exclusions JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_settings (
  user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  calorie_target INTEGER NOT NULL DEFAULT 1900 CHECK (calorie_target >= 800 AND calorie_target <= 8000),
  protein_target_g INTEGER NOT NULL DEFAULT 95 CHECK (protein_target_g >= 20 AND protein_target_g <= 400),
  carbs_target_g INTEGER NOT NULL DEFAULT 220 CHECK (carbs_target_g >= 20 AND carbs_target_g <= 800),
  fat_target_g INTEGER NOT NULL DEFAULT 60 CHECK (fat_target_g >= 10 AND fat_target_g <= 300),
  fibre_target_g INTEGER NOT NULL DEFAULT 32 CHECK (fibre_target_g >= 5 AND fibre_target_g <= 150),
  water_target_ml INTEGER NOT NULL DEFAULT 2500 CHECK (water_target_ml >= 500 AND water_target_ml <= 10000),
  step_target INTEGER NOT NULL DEFAULT 8000 CHECK (step_target >= 500 AND step_target <= 100000),
  weight_unit TEXT NOT NULL DEFAULT 'kg' CHECK (weight_unit IN ('kg', 'lb')),
  measurement_unit TEXT NOT NULL DEFAULT 'cm' CHECK (measurement_unit IN ('cm', 'in')),
  volume_unit TEXT NOT NULL DEFAULT 'ml' CHECK (volume_unit IN ('ml', 'oz')),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS foods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  grocery_category TEXT NOT NULL CHECK (grocery_category IN (
    'Vegetables', 'Fruits', 'Dairy', 'Pulses and legumes',
    'Grains and flour', 'Protein sources', 'Nuts and seeds', 'Other'
  )),
  measurement_type TEXT NOT NULL CHECK (measurement_type IN ('raw', 'cooked')),
  reference_grams NUMERIC(7,1) NOT NULL DEFAULT 100 CHECK (reference_grams > 0),
  calories NUMERIC(7,1) NOT NULL CHECK (calories >= 0),
  protein_g NUMERIC(6,1) NOT NULL CHECK (protein_g >= 0),
  carbs_g NUMERIC(6,1) NOT NULL CHECK (carbs_g >= 0),
  fat_g NUMERIC(6,1) NOT NULL CHECK (fat_g >= 0),
  fibre_g NUMERIC(6,1) NOT NULL DEFAULT 0 CHECK (fibre_g >= 0),
  sugar_g NUMERIC(6,1) CHECK (sugar_g IS NULL OR sugar_g >= 0),
  is_estimated BOOLEAN NOT NULL DEFAULT FALSE,
  source_type TEXT NOT NULL DEFAULT 'standard_reference' CHECK (source_type IN ('standard_reference', 'estimated', 'package_label', 'user_custom')),
  dietary_tags JSONB NOT NULL DEFAULT '["vegetarian"]'::jsonb,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_foods_name ON foods(name);
CREATE INDEX IF NOT EXISTS idx_foods_category ON foods(category);

CREATE TABLE IF NOT EXISTS custom_foods (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  base_food_id UUID REFERENCES foods(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  brand_or_label TEXT,
  category TEXT NOT NULL DEFAULT 'Custom',
  grocery_category TEXT NOT NULL DEFAULT 'Other' CHECK (grocery_category IN (
    'Vegetables', 'Fruits', 'Dairy', 'Pulses and legumes',
    'Grains and flour', 'Protein sources', 'Nuts and seeds', 'Other'
  )),
  measurement_type TEXT NOT NULL CHECK (measurement_type IN ('raw', 'cooked')),
  reference_grams NUMERIC(7,1) NOT NULL DEFAULT 100 CHECK (reference_grams > 0),
  calories NUMERIC(7,1) NOT NULL CHECK (calories >= 0),
  protein_g NUMERIC(6,1) NOT NULL CHECK (protein_g >= 0),
  carbs_g NUMERIC(6,1) NOT NULL CHECK (carbs_g >= 0),
  fat_g NUMERIC(6,1) NOT NULL CHECK (fat_g >= 0),
  fibre_g NUMERIC(6,1) NOT NULL DEFAULT 0 CHECK (fibre_g >= 0),
  sugar_g NUMERIC(6,1) CHECK (sugar_g IS NULL OR sugar_g >= 0),
  is_estimated BOOLEAN NOT NULL DEFAULT FALSE,
  source_type TEXT NOT NULL DEFAULT 'user_custom' CHECK (source_type IN ('standard_reference', 'estimated', 'package_label', 'user_custom')),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_custom_foods_user_id ON custom_foods(user_id);

CREATE TABLE IF NOT EXISTS user_food_favorites (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  food_id UUID REFERENCES foods(id) ON DELETE CASCADE,
  custom_food_id UUID REFERENCES custom_foods(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK ((food_id IS NOT NULL AND custom_food_id IS NULL) OR (food_id IS NULL AND custom_food_id IS NOT NULL)),
  UNIQUE(user_id, food_id),
  UNIQUE(user_id, custom_food_id)
);

CREATE TABLE IF NOT EXISTS food_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  log_date DATE NOT NULL,
  meal_type TEXT NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'snack', 'dinner')),
  food_id UUID REFERENCES foods(id) ON DELETE SET NULL,
  custom_food_id UUID REFERENCES custom_foods(id) ON DELETE SET NULL,
  food_name TEXT NOT NULL,
  quantity_g NUMERIC(7,1) NOT NULL CHECK (quantity_g > 0),
  measurement_type TEXT NOT NULL CHECK (measurement_type IN ('raw', 'cooked')),
  calories NUMERIC(7,1) NOT NULL CHECK (calories >= 0),
  protein_g NUMERIC(6,1) NOT NULL CHECK (protein_g >= 0),
  carbs_g NUMERIC(6,1) NOT NULL CHECK (carbs_g >= 0),
  fat_g NUMERIC(6,1) NOT NULL CHECK (fat_g >= 0),
  fibre_g NUMERIC(6,1) NOT NULL DEFAULT 0 CHECK (fibre_g >= 0),
  sugar_g NUMERIC(6,1) CHECK (sugar_g IS NULL OR sugar_g >= 0),
  is_estimated BOOLEAN NOT NULL DEFAULT FALSE,
  source_type TEXT NOT NULL DEFAULT 'standard_reference',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_food_logs_user_date ON food_logs(user_id, log_date);

CREATE TABLE IF NOT EXISTS meal_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  meal_type TEXT NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'snack', 'dinner')),
  cooking_instructions TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_meal_templates_user_id ON meal_templates(user_id);

CREATE TABLE IF NOT EXISTS meal_template_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID NOT NULL REFERENCES meal_templates(id) ON DELETE CASCADE,
  food_id UUID REFERENCES foods(id) ON DELETE SET NULL,
  custom_food_id UUID REFERENCES custom_foods(id) ON DELETE SET NULL,
  food_name TEXT NOT NULL,
  grocery_category TEXT NOT NULL DEFAULT 'Other',
  quantity_g NUMERIC(7,1) NOT NULL CHECK (quantity_g > 0),
  measurement_type TEXT NOT NULL CHECK (measurement_type IN ('raw', 'cooked')),
  calories NUMERIC(7,1) NOT NULL CHECK (calories >= 0),
  protein_g NUMERIC(6,1) NOT NULL CHECK (protein_g >= 0),
  carbs_g NUMERIC(6,1) NOT NULL CHECK (carbs_g >= 0),
  fat_g NUMERIC(6,1) NOT NULL CHECK (fat_g >= 0),
  fibre_g NUMERIC(6,1) NOT NULL DEFAULT 0 CHECK (fibre_g >= 0),
  sugar_g NUMERIC(6,1) CHECK (sugar_g IS NULL OR sugar_g >= 0),
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_meal_template_items_template_id ON meal_template_items(template_id);

CREATE TABLE IF NOT EXISTS weekly_meal_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  week_start_date DATE NOT NULL,
  mode TEXT NOT NULL DEFAULT 'same_every_day' CHECK (mode IN ('same_every_day', 'custom_days')),
  notes TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_weekly_meal_plans_user_week ON weekly_meal_plans(user_id, week_start_date DESC);

CREATE TABLE IF NOT EXISTS planned_meals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id UUID NOT NULL REFERENCES weekly_meal_plans(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day_of_week INTEGER NOT NULL CHECK (day_of_week >= 0 AND day_of_week <= 7),
  meal_type TEXT NOT NULL CHECK (meal_type IN ('breakfast', 'lunch', 'snack', 'dinner')),
  meal_name TEXT NOT NULL,
  cooking_instructions TEXT,
  notes TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_planned_meals_plan_id ON planned_meals(plan_id, day_of_week);

CREATE TABLE IF NOT EXISTS planned_food_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  planned_meal_id UUID NOT NULL REFERENCES planned_meals(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  food_id UUID REFERENCES foods(id) ON DELETE SET NULL,
  custom_food_id UUID REFERENCES custom_foods(id) ON DELETE SET NULL,
  food_name TEXT NOT NULL,
  grocery_category TEXT NOT NULL DEFAULT 'Other',
  quantity_g NUMERIC(7,1) NOT NULL CHECK (quantity_g > 0),
  measurement_type TEXT NOT NULL CHECK (measurement_type IN ('raw', 'cooked')),
  calories NUMERIC(7,1) NOT NULL CHECK (calories >= 0),
  protein_g NUMERIC(6,1) NOT NULL CHECK (protein_g >= 0),
  carbs_g NUMERIC(6,1) NOT NULL CHECK (carbs_g >= 0),
  fat_g NUMERIC(6,1) NOT NULL CHECK (fat_g >= 0),
  fibre_g NUMERIC(6,1) NOT NULL DEFAULT 0 CHECK (fibre_g >= 0),
  sugar_g NUMERIC(6,1) CHECK (sugar_g IS NULL OR sugar_g >= 0),
  is_estimated BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_planned_food_items_meal_id ON planned_food_items(planned_meal_id);

CREATE TABLE IF NOT EXISTS grocery_lists (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_id UUID REFERENCES weekly_meal_plans(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  week_start_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_grocery_lists_user_id ON grocery_lists(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS grocery_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  grocery_list_id UUID NOT NULL REFERENCES grocery_lists(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  item_name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN (
    'Vegetables', 'Fruits', 'Dairy', 'Pulses and legumes',
    'Grains and flour', 'Protein sources', 'Nuts and seeds', 'Other'
  )),
  quantity_value NUMERIC(9,2) NOT NULL CHECK (quantity_value > 0),
  unit TEXT NOT NULL DEFAULT 'g',
  is_purchased BOOLEAN NOT NULL DEFAULT FALSE,
  is_manual BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_grocery_items_list_id ON grocery_items(grocery_list_id);

CREATE TABLE IF NOT EXISTS water_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  log_date DATE NOT NULL,
  amount_ml INTEGER NOT NULL CHECK (amount_ml > 0 AND amount_ml <= 5000),
  notes TEXT,
  logged_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_water_logs_user_date ON water_logs(user_id, log_date);

CREATE TABLE IF NOT EXISTS weight_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  log_date DATE NOT NULL,
  weight_kg NUMERIC(5,2) NOT NULL CHECK (weight_kg >= 20 AND weight_kg <= 350),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_weight_logs_user_date ON weight_logs(user_id, log_date DESC);

CREATE TABLE IF NOT EXISTS body_measurements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  log_date DATE NOT NULL,
  waist_cm NUMERIC(5,1) CHECK (waist_cm IS NULL OR (waist_cm >= 30 AND waist_cm <= 250)),
  hip_cm NUMERIC(5,1) CHECK (hip_cm IS NULL OR (hip_cm >= 30 AND hip_cm <= 250)),
  thigh_cm NUMERIC(5,1) CHECK (thigh_cm IS NULL OR (thigh_cm >= 20 AND thigh_cm <= 150)),
  arm_cm NUMERIC(5,1) CHECK (arm_cm IS NULL OR (arm_cm >= 10 AND arm_cm <= 100)),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_body_measurements_user_date ON body_measurements(user_id, log_date DESC);

CREATE TABLE IF NOT EXISTS exercises (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT UNIQUE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN (
    'Strength training', 'Walking', 'Cardio', 'Core workouts', 'Mobility', 'Rest days'
  )),
  muscle_group TEXT NOT NULL,
  default_sets INTEGER,
  default_reps INTEGER,
  default_duration_min INTEGER,
  instructions TEXT,
  is_custom BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_exercises_category ON exercises(category);

CREATE TABLE IF NOT EXISTS workout_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  day_of_week INTEGER CHECK (day_of_week IS NULL OR (day_of_week >= 1 AND day_of_week <= 7)),
  category TEXT NOT NULL CHECK (category IN (
    'Strength training', 'Walking', 'Cardio', 'Core workouts', 'Mobility', 'Rest days'
  )),
  notes TEXT,
  is_template BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workout_plans_user_id ON workout_plans(user_id);

CREATE TABLE IF NOT EXISTS workout_plan_exercises (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workout_plan_id UUID NOT NULL REFERENCES workout_plans(id) ON DELETE CASCADE,
  exercise_id UUID REFERENCES exercises(id) ON DELETE SET NULL,
  exercise_name TEXT NOT NULL,
  muscle_group TEXT NOT NULL,
  sets INTEGER,
  reps INTEGER,
  weight_kg NUMERIC(6,2),
  duration_min INTEGER,
  notes TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_workout_plan_exercises_plan_id ON workout_plan_exercises(workout_plan_id);

CREATE TABLE IF NOT EXISTS workout_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  log_date DATE NOT NULL,
  workout_plan_id UUID REFERENCES workout_plans(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN (
    'Strength training', 'Walking', 'Cardio', 'Core workouts', 'Mobility', 'Rest days'
  )),
  completed BOOLEAN NOT NULL DEFAULT TRUE,
  duration_min INTEGER,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workout_logs_user_date ON workout_logs(user_id, log_date DESC);

CREATE TABLE IF NOT EXISTS workout_exercise_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  workout_log_id UUID NOT NULL REFERENCES workout_logs(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  exercise_id UUID REFERENCES exercises(id) ON DELETE SET NULL,
  exercise_name TEXT NOT NULL,
  muscle_group TEXT NOT NULL,
  sets INTEGER,
  reps INTEGER,
  weight_kg NUMERIC(6,2),
  duration_min INTEGER,
  notes TEXT,
  log_date DATE NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_workout_exercise_logs_user_ex ON workout_exercise_logs(user_id, exercise_name, log_date DESC);

CREATE TABLE IF NOT EXISTS step_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  log_date DATE NOT NULL,
  steps INTEGER NOT NULL CHECK (steps >= 0 AND steps <= 200000),
  walking_duration_min INTEGER CHECK (walking_duration_min IS NULL OR walking_duration_min >= 0),
  distance_km NUMERIC(6,2) CHECK (distance_km IS NULL OR distance_km >= 0),
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_step_logs_user_date ON step_logs(user_id, log_date DESC);

CREATE TABLE IF NOT EXISTS habits (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Wellness',
  description TEXT,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_habits_user_id ON habits(user_id);

CREATE TABLE IF NOT EXISTS habit_completions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  habit_id UUID NOT NULL REFERENCES habits(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  log_date DATE NOT NULL,
  completed BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(habit_id, log_date)
);

CREATE INDEX IF NOT EXISTS idx_habit_completions_user_date ON habit_completions(user_id, log_date DESC);
