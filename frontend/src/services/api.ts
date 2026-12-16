import type {
  AnalyticsResponse,
  AuthBundleResponse,
  BodyMeasurement,
  DashboardResponse,
  ExerciseLibraryItem,
  FoodItem,
  FoodLogEntry,
  GroceryCategory,
  GroceryList,
  Habit,
  HabitWithStatus,
  MealPlanMode,
  MealReplacementOption,
  MealTemplate,
  MealType,
  MeasurementType,
  PlannedVsActualData,
  SetupStatusResponse,
  StepLog,
  User,
  UserProfile,
  UserSettings,
  WaterLog,
  WeeklyMealPlan,
  WeightLog,
  WeightOverviewResponse,
  WorkoutCategory,
  WorkoutLog,
  WorkoutPlan,
} from '../types';

export class ApiError extends Error {
  status: number;
  code?: string;
  details?: unknown;

  constructor(status: number, message: string, code?: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

async function apiFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const headers: Record<string, string> = {
    ...(init.headers as Record<string, string> | undefined),
  };
  if (init.body !== undefined && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(url, {
    ...init,
    headers,
    credentials: 'include',
  });

  const text = await res.text();
  let json: any = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = null;
    }
  }

  if (!res.ok) {
    throw new ApiError(
      res.status,
      json?.error || `Request failed (${res.status})`,
      json?.code,
      json?.details
    );
  }

  return json as T;
}

export const authApi = {
  getSetupStatus: () => apiFetch<SetupStatusResponse>('/api/auth/setup-status'),
  setupOwner: (body: { name: string; email: string; password: string }) =>
    apiFetch<AuthBundleResponse>('/api/auth/setup', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  register: (body: { name: string; email: string; password: string }) =>
    apiFetch<AuthBundleResponse>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  login: (body: { email: string; password: string }) =>
    apiFetch<AuthBundleResponse>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  logout: () => apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' }),
  me: () => apiFetch<AuthBundleResponse>('/api/auth/me'),
  changePassword: (body: { current_password: string; new_password: string }) =>
    apiFetch<{ ok: boolean }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
};

export const dashboardApi = {
  get: (date?: string) =>
    apiFetch<DashboardResponse>(
      `/api/dashboard${date ? `?date=${encodeURIComponent(date)}` : ''}`
    ),
};

export const analyticsApi = {
  get: (range: 'weekly' | 'monthly') =>
    apiFetch<AnalyticsResponse>(`/api/analytics?range=${range}`),
};

export const foodsApi = {
  list: (params: {
    search?: string;
    category?: string;
    favoritesOnly?: boolean;
    customOnly?: boolean;
    measurementType?: MeasurementType;
  } = {}) => {
    const sp = new URLSearchParams();
    if (params.search) sp.set('search', params.search);
    if (params.category) sp.set('category', params.category);
    if (params.favoritesOnly) sp.set('favoritesOnly', 'true');
    if (params.customOnly) sp.set('customOnly', 'true');
    if (params.measurementType) sp.set('measurementType', params.measurementType);
    const qs = sp.toString();
    return apiFetch<{ foods: FoodItem[] }>(`/api/foods${qs ? `?${qs}` : ''}`);
  },
  createCustom: (body: Record<string, unknown>) =>
    apiFetch<{ food: FoodItem }>('/api/foods/custom', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateCustom: (id: string, body: Record<string, unknown>) =>
    apiFetch<{ food: FoodItem }>(`/api/foods/custom/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  deleteCustom: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/foods/custom/${id}`, { method: 'DELETE' }),
  toggleFavorite: (body: { food_id?: string | null; custom_food_id?: string | null }) =>
    apiFetch<{ is_favorite: boolean }>('/api/foods/favorites/toggle', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  getLogs: (date: string) =>
    apiFetch<{
      date: string;
      logs: FoodLogEntry[];
      totals: FoodLogEntry;
      planned_vs_actual: PlannedVsActualData;
    }>(`/api/foods/logs?date=${encodeURIComponent(date)}`),
  createLog: (body: Record<string, unknown>) =>
    apiFetch<{ entry: FoodLogEntry }>('/api/foods/logs', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateLog: (id: string, body: Record<string, unknown>) =>
    apiFetch<{ entry: FoodLogEntry }>(`/api/foods/logs/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  deleteLog: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/foods/logs/${id}`, { method: 'DELETE' }),
  copyDay: (body: { source_date: string; target_date: string; meal_type?: MealType }) =>
    apiFetch<{ entries: FoodLogEntry[] }>('/api/foods/logs/copy-day', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  logPlannedMeal: (body: { planned_meal_id: string; target_date: string }) =>
    apiFetch<{ entries: FoodLogEntry[] }>('/api/foods/logs/log-planned-meal', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  listTemplates: () => apiFetch<{ templates: MealTemplate[] }>('/api/foods/templates'),
  createTemplate: (body: Record<string, unknown>) =>
    apiFetch<{ template: MealTemplate }>('/api/foods/templates', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  applyTemplate: (id: string, body: { log_date: string; meal_type?: MealType }) =>
    apiFetch<{ entries: FoodLogEntry[] }>(`/api/foods/templates/${id}/apply`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  deleteTemplate: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/foods/templates/${id}`, { method: 'DELETE' }),
};

export const mealPlanApi = {
  list: () => apiFetch<{ plans: WeeklyMealPlan[] }>('/api/meal-plans'),
  getActive: () => apiFetch<{ plan: WeeklyMealPlan | null }>('/api/meal-plans/active'),
  getById: (id: string) => apiFetch<{ plan: WeeklyMealPlan }>(`/api/meal-plans/${id}`),
  create: (body: {
    title: string;
    week_start_date: string;
    mode?: MealPlanMode;
    notes?: string | null;
    copy_from_plan_id?: string | null;
    set_active?: boolean;
  }) =>
    apiFetch<{ plan: WeeklyMealPlan }>('/api/meal-plans', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  update: (
    id: string,
    body: {
      title?: string;
      week_start_date?: string;
      mode?: MealPlanMode;
      notes?: string | null;
      is_active?: boolean;
      source_day_for_all?: number;
    }
  ) =>
    apiFetch<{ plan: WeeklyMealPlan }>(`/api/meal-plans/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  delete: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/meal-plans/${id}`, { method: 'DELETE' }),
  copyDay: (
    planId: string,
    body: {
      source_day: number;
      target_days: number[];
      meal_id?: string;
      replace_existing?: boolean;
    }
  ) =>
    apiFetch<{ plan: WeeklyMealPlan }>(`/api/meal-plans/${planId}/copy-day`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  addMeal: (planId: string, body: Record<string, unknown>) =>
    apiFetch<{ plan: WeeklyMealPlan }>(`/api/meal-plans/${planId}/meals`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateMeal: (planId: string, mealId: string, body: Record<string, unknown>) =>
    apiFetch<{ plan: WeeklyMealPlan }>(
      `/api/meal-plans/${planId}/meals/${mealId}`,
      { method: 'PUT', body: JSON.stringify(body) }
    ),
  deleteMeal: (planId: string, mealId: string) =>
    apiFetch<{ plan: WeeklyMealPlan }>(
      `/api/meal-plans/${planId}/meals/${mealId}`,
      { method: 'DELETE' }
    ),
  addItem: (planId: string, mealId: string, body: Record<string, unknown>) =>
    apiFetch<{ plan: WeeklyMealPlan }>(
      `/api/meal-plans/${planId}/meals/${mealId}/items`,
      { method: 'POST', body: JSON.stringify(body) }
    ),
  updateItem: (
    planId: string,
    mealId: string,
    itemId: string,
    body: Record<string, unknown>
  ) =>
    apiFetch<{ plan: WeeklyMealPlan }>(
      `/api/meal-plans/${planId}/meals/${mealId}/items/${itemId}`,
      { method: 'PUT', body: JSON.stringify(body) }
    ),
  deleteItem: (planId: string, mealId: string, itemId: string) =>
    apiFetch<{ plan: WeeklyMealPlan }>(
      `/api/meal-plans/${planId}/meals/${mealId}/items/${itemId}`,
      { method: 'DELETE' }
    ),
  getReplacements: (planId: string, mealId: string) =>
    apiFetch<{ options: MealReplacementOption[] }>(
      `/api/meal-plans/${planId}/meals/${mealId}/replacements`
    ),
  replaceMeal: (planId: string, mealId: string, body: Record<string, unknown>) =>
    apiFetch<{ plan: WeeklyMealPlan }>(
      `/api/meal-plans/${planId}/meals/${mealId}/replace`,
      { method: 'POST', body: JSON.stringify(body) }
    ),
};

export const groceryApi = {
  list: () => apiFetch<{ lists: GroceryList[] }>('/api/groceries'),
  get: (id: string) => apiFetch<{ list: GroceryList }>(`/api/groceries/${id}`),
  generate: (planId: string) =>
    apiFetch<{ list: GroceryList }>('/api/groceries/generate', {
      method: 'POST',
      body: JSON.stringify({ plan_id: planId }),
    }),
  addItem: (
    listId: string,
    body: {
      item_name: string;
      category: GroceryCategory;
      quantity_value: number;
      unit: string;
      notes?: string | null;
    }
  ) =>
    apiFetch<{ list: GroceryList }>(`/api/groceries/${listId}/items`, {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateItem: (
    listId: string,
    itemId: string,
    body: Partial<{
      item_name: string;
      category: GroceryCategory;
      quantity_value: number;
      unit: string;
      is_purchased: boolean;
      notes: string | null;
    }>
  ) =>
    apiFetch<{ list: GroceryList }>(
      `/api/groceries/${listId}/items/${itemId}`,
      { method: 'PUT', body: JSON.stringify(body) }
    ),
  deleteItem: (listId: string, itemId: string) =>
    apiFetch<{ list: GroceryList }>(
      `/api/groceries/${listId}/items/${itemId}`,
      { method: 'DELETE' }
    ),
  deleteList: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/groceries/${id}`, { method: 'DELETE' }),
};

export const trackingApi = {
  getWater: (date: string) =>
    apiFetch<{
      date: string;
      target_ml: number;
      total_ml: number;
      entries: WaterLog[];
      weekly_chart: Array<{ date: string; total_ml: number; target_ml: number }>;
      history: WaterLog[];
    }>(`/api/tracking/water?date=${encodeURIComponent(date)}`),
  addWater: (body: { log_date: string; amount_ml: number; notes?: string | null }) =>
    apiFetch<{ entry: WaterLog }>('/api/tracking/water', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateWater: (
    id: string,
    body: { log_date?: string; amount_ml?: number; notes?: string | null }
  ) =>
    apiFetch<{ entry: WaterLog }>(`/api/tracking/water/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  deleteWater: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/tracking/water/${id}`, { method: 'DELETE' }),

  getWeightOverview: () =>
    apiFetch<WeightOverviewResponse>('/api/tracking/weight'),
  addWeight: (body: { log_date: string; weight_kg: number; notes?: string | null }) =>
    apiFetch<{ entry: WeightLog }>('/api/tracking/weight', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateWeight: (
    id: string,
    body: { log_date?: string; weight_kg?: number; notes?: string | null }
  ) =>
    apiFetch<{ entry: WeightLog }>(`/api/tracking/weight/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  deleteWeight: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/tracking/weight/${id}`, { method: 'DELETE' }),

  addMeasurement: (body: {
    log_date: string;
    waist_cm?: number | null;
    hip_cm?: number | null;
    thigh_cm?: number | null;
    arm_cm?: number | null;
    notes?: string | null;
  }) =>
    apiFetch<{ entry: BodyMeasurement }>('/api/tracking/measurements', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateMeasurement: (id: string, body: Record<string, unknown>) =>
    apiFetch<{ entry: BodyMeasurement }>(`/api/tracking/measurements/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  deleteMeasurement: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/tracking/measurements/${id}`, {
      method: 'DELETE',
    }),

  getSteps: (date: string) =>
    apiFetch<{
      date: string;
      target: number;
      today_steps: number;
      today_duration_min: number;
      today_distance_km: number;
      weekly_chart: Array<{ date: string; steps: number; target: number }>;
      history: StepLog[];
    }>(`/api/tracking/steps?date=${encodeURIComponent(date)}`),
  addSteps: (body: {
    log_date: string;
    steps: number;
    walking_duration_min?: number | null;
    distance_km?: number | null;
    notes?: string | null;
  }) =>
    apiFetch<{ entry: StepLog }>('/api/tracking/steps', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateSteps: (id: string, body: Record<string, unknown>) =>
    apiFetch<{ entry: StepLog }>(`/api/tracking/steps/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  deleteSteps: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/tracking/steps/${id}`, { method: 'DELETE' }),
};

export const workoutApi = {
  listExercises: (category?: string) =>
    apiFetch<{ exercises: ExerciseLibraryItem[] }>(
      `/api/workouts/exercises${
        category ? `?category=${encodeURIComponent(category)}` : ''
      }`
    ),
  createExercise: (body: Record<string, unknown>) =>
    apiFetch<{ exercise: ExerciseLibraryItem }>('/api/workouts/exercises', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  listPlans: () => apiFetch<{ plans: WorkoutPlan[] }>('/api/workouts/plans'),
  createPlan: (body: {
    title: string;
    day_of_week?: number | null;
    category: WorkoutCategory;
    notes?: string | null;
    is_template?: boolean;
    exercises: Array<Record<string, unknown>>;
  }) =>
    apiFetch<{ plan: WorkoutPlan }>('/api/workouts/plans', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updatePlan: (id: string, body: Record<string, unknown>) =>
    apiFetch<{ plan: WorkoutPlan }>(`/api/workouts/plans/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  deletePlan: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/workouts/plans/${id}`, { method: 'DELETE' }),
  applyTemplate: (templateId: string, dayOfWeek: number) =>
    apiFetch<{ plan: WorkoutPlan }>(
      `/api/workouts/plans/${templateId}/apply-template`,
      { method: 'POST', body: JSON.stringify({ day_of_week: dayOfWeek }) }
    ),
  listLogs: () => apiFetch<{ logs: WorkoutLog[] }>('/api/workouts/logs'),
  createLog: (body: Record<string, unknown>) =>
    apiFetch<{ log: WorkoutLog }>('/api/workouts/logs', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateLog: (id: string, body: Record<string, unknown>) =>
    apiFetch<{ log: WorkoutLog }>(`/api/workouts/logs/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  deleteLog: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/workouts/logs/${id}`, { method: 'DELETE' }),
  getProgress: (exerciseName?: string) =>
    apiFetch<{
      tracked_exercises: string[];
      selected_exercise: string;
      entries: Array<{
        id: string;
        log_date: string;
        sets: number | null;
        reps: number | null;
        weight_kg: number | null;
        duration_min: number | null;
        notes: string | null;
      }>;
    }>(
      `/api/workouts/progress${
        exerciseName ? `?exerciseName=${encodeURIComponent(exerciseName)}` : ''
      }`
    ),
};

export const habitsApi = {
  list: (date: string) =>
    apiFetch<{
      date: string;
      habits: HabitWithStatus[];
      completed_today_count: number;
      total_active_count: number;
      weekly_overall_pct: number;
    }>(`/api/habits?date=${encodeURIComponent(date)}`),
  create: (body: { title: string; category?: string; description?: string | null }) =>
    apiFetch<{ habit: Habit }>('/api/habits', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  createStarterPack: () =>
    apiFetch<{ created: Habit[] }>('/api/habits/starter-pack', { method: 'POST' }),
  update: (id: string, body: Record<string, unknown>) =>
    apiFetch<{ habit: Habit }>(`/api/habits/${id}`, {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  delete: (id: string) =>
    apiFetch<{ ok: boolean }>(`/api/habits/${id}`, { method: 'DELETE' }),
  toggle: (id: string, date: string) =>
    apiFetch<{ completed: boolean }>(`/api/habits/${id}/toggle`, {
      method: 'POST',
      body: JSON.stringify({ date }),
    }),
};

export const settingsApi = {
  get: () =>
    apiFetch<{
      user: User;
      profile: UserProfile;
      settings: UserSettings;
      accessSettings: { allow_public_registration: boolean } | null;
      managedUsers: User[] | null;
    }>('/api/settings'),
  updateProfile: (body: Record<string, unknown>) =>
    apiFetch<{ user: User; profile: UserProfile }>('/api/settings/profile', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  updateTargets: (body: Record<string, unknown>) =>
    apiFetch<{ settings: UserSettings }>('/api/settings/targets', {
      method: 'PUT',
      body: JSON.stringify(body),
    }),
  updateAccess: (allowPublicRegistration: boolean) =>
    apiFetch<{ allow_public_registration: boolean }>('/api/settings/access', {
      method: 'PUT',
      body: JSON.stringify({ allow_public_registration: allowPublicRegistration }),
    }),
  createMember: (body: {
    name: string;
    email: string;
    password: string;
    role?: 'owner' | 'member';
  }) =>
    apiFetch<{ user: User }>('/api/settings/users', {
      method: 'POST',
      body: JSON.stringify(body),
    }),
  updateMemberStatus: (id: string, isActive: boolean) =>
    apiFetch<{ user: User }>(`/api/settings/users/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ is_active: isActive }),
    }),
};
