import { DbClient, query, withTransaction } from '../db/pool';
import { AppError } from '../middleware/errorHandler';
import { getIsoDayOfWeek, normalizeDateValue } from '../utils/date';
import {
  FoodItem,
  FoodLogEntry,
  FoodSourceType,
  GroceryCategory,
  MacroValues,
  MealTemplate,
  MealTemplateItem,
  MealType,
  MeasurementType,
  scaleMacros,
  sumMacros,
} from '../../../shared/types';

function mapStandardFood(row: any, favSet: Set<string>): FoodItem {
  return {
    id: row.id,
    kind: 'standard',
    name: row.name,
    brand_or_label: null,
    category: row.category,
    grocery_category: row.grocery_category,
    measurement_type: row.measurement_type,
    reference_grams: Number(row.reference_grams),
    calories: Number(row.calories),
    protein_g: Number(row.protein_g),
    carbs_g: Number(row.carbs_g),
    fat_g: Number(row.fat_g),
    fibre_g: Number(row.fibre_g),
    sugar_g:
      row.sugar_g !== null && row.sugar_g !== undefined
        ? Number(row.sugar_g)
        : null,
    is_estimated: Boolean(row.is_estimated),
    source_type: row.source_type,
    dietary_tags: Array.isArray(row.dietary_tags) ? row.dietary_tags : ['vegetarian'],
    notes: row.notes || null,
    is_favorite: favSet.has(`std:${row.id}`),
  };
}

function mapCustomFood(row: any, favSet: Set<string>): FoodItem {
  return {
    id: row.id,
    kind: 'custom',
    name: row.name,
    brand_or_label: row.brand_or_label || null,
    category: row.category,
    grocery_category: row.grocery_category,
    measurement_type: row.measurement_type,
    reference_grams: Number(row.reference_grams),
    calories: Number(row.calories),
    protein_g: Number(row.protein_g),
    carbs_g: Number(row.carbs_g),
    fat_g: Number(row.fat_g),
    fibre_g: Number(row.fibre_g),
    sugar_g:
      row.sugar_g !== null && row.sugar_g !== undefined
        ? Number(row.sugar_g)
        : null,
    is_estimated: Boolean(row.is_estimated),
    source_type: row.source_type,
    dietary_tags: ['vegetarian'],
    notes: row.notes || null,
    is_favorite: favSet.has(`cst:${row.id}`),
  };
}

function mapFoodLog(row: any): FoodLogEntry {
  return {
    id: row.id,
    user_id: row.user_id,
    log_date: normalizeDateValue(row.log_date),
    meal_type: row.meal_type,
    food_id: row.food_id || null,
    custom_food_id: row.custom_food_id || null,
    food_name: row.food_name,
    quantity_g: Number(row.quantity_g),
    measurement_type: row.measurement_type,
    calories: Number(row.calories),
    protein_g: Number(row.protein_g),
    carbs_g: Number(row.carbs_g),
    fat_g: Number(row.fat_g),
    fibre_g: Number(row.fibre_g),
    sugar_g:
      row.sugar_g !== null && row.sugar_g !== undefined
        ? Number(row.sugar_g)
        : null,
    is_estimated: Boolean(row.is_estimated),
    source_type: row.source_type,
    notes: row.notes || null,
    created_at: new Date(row.created_at).toISOString(),
    updated_at: new Date(row.updated_at).toISOString(),
  };
}

export async function listFoods(
  userId: string,
  filters: {
    search?: string;
    category?: string;
    favoritesOnly?: boolean;
    measurementType?: MeasurementType;
    customOnly?: boolean;
  } = {}
): Promise<FoodItem[]> {
  const favRes = await query<{
    food_id: string | null;
    custom_food_id: string | null;
  }>(
    'SELECT food_id, custom_food_id FROM user_food_favorites WHERE user_id = $1',
    [userId]
  );
  const favSet = new Set<string>();
  for (const f of favRes.rows) {
    if (f.food_id) favSet.add(`std:${f.food_id}`);
    if (f.custom_food_id) favSet.add(`cst:${f.custom_food_id}`);
  }

  const customRes = await query(
    'SELECT * FROM custom_foods WHERE user_id = $1 ORDER BY name ASC',
    [userId]
  );
  const customItems = customRes.rows.map((r) => mapCustomFood(r, favSet));

  let standardItems: FoodItem[] = [];
  if (!filters.customOnly) {
    const stdRes = await query('SELECT * FROM foods ORDER BY name ASC');
    standardItems = stdRes.rows.map((r) => mapStandardFood(r, favSet));
  }

  let combined = [...customItems, ...standardItems];

  const q = filters.search?.trim().toLowerCase();
  if (q) {
    combined = combined.filter(
      (item) =>
        item.name.toLowerCase().includes(q) ||
        (item.brand_or_label && item.brand_or_label.toLowerCase().includes(q)) ||
        item.category.toLowerCase().includes(q)
    );
  }
  if (filters.category && filters.category !== 'All') {
    combined = combined.filter(
      (item) =>
        item.category === filters.category ||
        item.grocery_category === filters.category
    );
  }
  if (filters.measurementType) {
    combined = combined.filter(
      (item) => item.measurement_type === filters.measurementType
    );
  }
  if (filters.favoritesOnly) {
    combined = combined.filter((item) => item.is_favorite);
  }

  return combined;
}

export async function resolveFoodReference(
  userId: string,
  foodId?: string | null,
  customFoodId?: string | null,
  db: DbClient = { query }
) {
  if (customFoodId) {
    const res = await db.query(
      'SELECT * FROM custom_foods WHERE id = $1 AND user_id = $2',
      [customFoodId, userId]
    );
    if (res.rows.length === 0) {
      throw new AppError(404, 'Custom food not found', 'NOT_FOUND');
    }
    const row = res.rows[0];
    return {
      kind: 'custom' as const,
      id: row.id,
      name: row.brand_or_label ? `${row.name} (${row.brand_or_label})` : row.name,
      grocery_category: row.grocery_category as GroceryCategory,
      measurement_type: row.measurement_type as MeasurementType,
      reference_grams: Number(row.reference_grams),
      calories: Number(row.calories),
      protein_g: Number(row.protein_g),
      carbs_g: Number(row.carbs_g),
      fat_g: Number(row.fat_g),
      fibre_g: Number(row.fibre_g),
      sugar_g:
        row.sugar_g !== null && row.sugar_g !== undefined
          ? Number(row.sugar_g)
          : null,
      is_estimated: Boolean(row.is_estimated),
      source_type: row.source_type as FoodSourceType,
    };
  }
  if (foodId) {
    const res = await db.query('SELECT * FROM foods WHERE id = $1', [foodId]);
    if (res.rows.length === 0) {
      throw new AppError(404, 'Food not found', 'NOT_FOUND');
    }
    const row = res.rows[0];
    return {
      kind: 'standard' as const,
      id: row.id,
      name: row.name,
      grocery_category: row.grocery_category as GroceryCategory,
      measurement_type: row.measurement_type as MeasurementType,
      reference_grams: Number(row.reference_grams),
      calories: Number(row.calories),
      protein_g: Number(row.protein_g),
      carbs_g: Number(row.carbs_g),
      fat_g: Number(row.fat_g),
      fibre_g: Number(row.fibre_g),
      sugar_g:
        row.sugar_g !== null && row.sugar_g !== undefined
          ? Number(row.sugar_g)
          : null,
      is_estimated: Boolean(row.is_estimated),
      source_type: row.source_type as FoodSourceType,
    };
  }
  return null;
}

export async function createCustomFood(
  userId: string,
  input: {
    base_food_id?: string | null;
    name: string;
    brand_or_label?: string | null;
    category?: string;
    grocery_category: GroceryCategory;
    measurement_type: MeasurementType;
    reference_grams: number;
    calories: number;
    protein_g: number;
    carbs_g: number;
    fat_g: number;
    fibre_g: number;
    sugar_g?: number | null;
    is_estimated?: boolean;
    source_type?: FoodSourceType;
    notes?: string | null;
  }
): Promise<FoodItem> {
  const res = await query(
    `INSERT INTO custom_foods (
      user_id, base_food_id, name, brand_or_label, category, grocery_category,
      measurement_type, reference_grams, calories, protein_g, carbs_g, fat_g,
      fibre_g, sugar_g, is_estimated, source_type, notes
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
    RETURNING *`,
    [
      userId,
      input.base_food_id ?? null,
      input.name.trim(),
      input.brand_or_label?.trim() || null,
      input.category?.trim() || 'Custom / Label',
      input.grocery_category,
      input.measurement_type,
      input.reference_grams,
      input.calories,
      input.protein_g,
      input.carbs_g,
      input.fat_g,
      input.fibre_g,
      input.sugar_g ?? null,
      input.is_estimated ?? false,
      input.source_type ?? 'user_custom',
      input.notes?.trim() || null,
    ]
  );
  return mapCustomFood(res.rows[0], new Set());
}

export async function updateCustomFood(
  userId: string,
  id: string,
  input: Partial<{
    name: string;
    brand_or_label: string | null;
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
    notes: string | null;
  }>
): Promise<FoodItem> {
  const existing = await query(
    'SELECT * FROM custom_foods WHERE id = $1 AND user_id = $2',
    [id, userId]
  );
  if (existing.rows.length === 0) {
    throw new AppError(404, 'Custom food not found', 'NOT_FOUND');
  }
  const cur = existing.rows[0];
  const res = await query(
    `UPDATE custom_foods SET
      name = $1,
      brand_or_label = $2,
      category = $3,
      grocery_category = $4,
      measurement_type = $5,
      reference_grams = $6,
      calories = $7,
      protein_g = $8,
      carbs_g = $9,
      fat_g = $10,
      fibre_g = $11,
      sugar_g = $12,
      is_estimated = $13,
      source_type = $14,
      notes = $15,
      updated_at = NOW()
     WHERE id = $16 AND user_id = $17
     RETURNING *`,
    [
      input.name?.trim() ?? cur.name,
      input.brand_or_label !== undefined ? input.brand_or_label : cur.brand_or_label,
      input.category ?? cur.category,
      input.grocery_category ?? cur.grocery_category,
      input.measurement_type ?? cur.measurement_type,
      input.reference_grams ?? cur.reference_grams,
      input.calories ?? cur.calories,
      input.protein_g ?? cur.protein_g,
      input.carbs_g ?? cur.carbs_g,
      input.fat_g ?? cur.fat_g,
      input.fibre_g ?? cur.fibre_g,
      input.sugar_g !== undefined ? input.sugar_g : cur.sugar_g,
      input.is_estimated !== undefined ? input.is_estimated : cur.is_estimated,
      input.source_type ?? cur.source_type,
      input.notes !== undefined ? input.notes : cur.notes,
      id,
      userId,
    ]
  );
  return mapCustomFood(res.rows[0], new Set());
}

export async function deleteCustomFood(userId: string, id: string): Promise<void> {
  const res = await query(
    'DELETE FROM custom_foods WHERE id = $1 AND user_id = $2 RETURNING id',
    [id, userId]
  );
  if (res.rows.length === 0) {
    throw new AppError(404, 'Custom food not found', 'NOT_FOUND');
  }
}

export async function toggleFavoriteFood(
  userId: string,
  input: { food_id?: string | null; custom_food_id?: string | null }
): Promise<{ is_favorite: boolean }> {
  if (input.food_id) {
    const existing = await query(
      'SELECT id FROM user_food_favorites WHERE user_id = $1 AND food_id = $2',
      [userId, input.food_id]
    );
    if (existing.rows.length > 0) {
      await query('DELETE FROM user_food_favorites WHERE id = $1', [
        existing.rows[0].id,
      ]);
      return { is_favorite: false };
    }
    await query(
      'INSERT INTO user_food_favorites (user_id, food_id) VALUES ($1, $2)',
      [userId, input.food_id]
    );
    return { is_favorite: true };
  }

  if (input.custom_food_id) {
    const own = await query(
      'SELECT id FROM custom_foods WHERE id = $1 AND user_id = $2',
      [input.custom_food_id, userId]
    );
    if (own.rows.length === 0) {
      throw new AppError(404, 'Custom food not found', 'NOT_FOUND');
    }
    const existing = await query(
      'SELECT id FROM user_food_favorites WHERE user_id = $1 AND custom_food_id = $2',
      [userId, input.custom_food_id]
    );
    if (existing.rows.length > 0) {
      await query('DELETE FROM user_food_favorites WHERE id = $1', [
        existing.rows[0].id,
      ]);
      return { is_favorite: false };
    }
    await query(
      'INSERT INTO user_food_favorites (user_id, custom_food_id) VALUES ($1, $2)',
      [userId, input.custom_food_id]
    );
    return { is_favorite: true };
  }

  throw new AppError(400, 'Provide food_id or custom_food_id', 'BAD_REQUEST');
}

export async function getFoodLogsForDate(userId: string, date: string) {
  const res = await query(
    `SELECT * FROM food_logs
     WHERE user_id = $1 AND log_date = $2
     ORDER BY created_at ASC`,
    [userId, date]
  );
  const logs = res.rows.map(mapFoodLog);
  const actualTotals = sumMacros(logs);

  // Also fetch planned meals for this date from active meal plan (or most recent matching week)
  const planRes = await query(
    `SELECT * FROM weekly_meal_plans
     WHERE user_id = $1 AND is_active = TRUE
     ORDER BY week_start_date DESC, updated_at DESC
     LIMIT 1`,
    [userId]
  );

  let plannedMealsForDay: any[] = [];
  let activePlanInfo: { id: string; title: string; mode: string } | null = null;

  if (planRes.rows.length > 0) {
    const plan = planRes.rows[0];
    activePlanInfo = { id: plan.id, title: plan.title, mode: plan.mode };
    const targetDay =
      plan.mode === 'same_every_day' ? 0 : getIsoDayOfWeek(date);

    const mealsRes = await query(
      `SELECT * FROM planned_meals
       WHERE plan_id = $1 AND user_id = $2 AND day_of_week = $3
       ORDER BY sort_order ASC, created_at ASC`,
      [plan.id, userId, targetDay]
    );

    if (mealsRes.rows.length > 0) {
      const mealIds = mealsRes.rows.map((m) => m.id);
      const itemsRes = await query(
        `SELECT * FROM planned_food_items
         WHERE planned_meal_id = ANY($1::uuid[])
         ORDER BY sort_order ASC, created_at ASC`,
        [mealIds]
      );
      const byMeal = new Map<string, any[]>();
      for (const item of itemsRes.rows) {
        const list = byMeal.get(item.planned_meal_id) || [];
        list.push({
          ...item,
          quantity_g: Number(item.quantity_g),
          calories: Number(item.calories),
          protein_g: Number(item.protein_g),
          carbs_g: Number(item.carbs_g),
          fat_g: Number(item.fat_g),
          fibre_g: Number(item.fibre_g),
          sugar_g:
            item.sugar_g !== null && item.sugar_g !== undefined
              ? Number(item.sugar_g)
              : null,
        });
        byMeal.set(item.planned_meal_id, list);
      }
      plannedMealsForDay = mealsRes.rows.map((m) => {
        const items = byMeal.get(m.id) || [];
        return {
          id: m.id,
          meal_type: m.meal_type,
          meal_name: m.meal_name,
          cooking_instructions: m.cooking_instructions || null,
          notes: m.notes || null,
          items,
          totals: sumMacros(items),
        };
      });
    }
  }

  const plannedTotals = sumMacros(plannedMealsForDay.map((m) => m.totals));

  const slots: MealType[] = ['breakfast', 'lunch', 'snack', 'dinner'];
  const slotComparison = slots.map((slot) => {
    const slotActual = sumMacros(logs.filter((l) => l.meal_type === slot));
    const slotPlanned = sumMacros(
      plannedMealsForDay.filter((m) => m.meal_type === slot).map((m) => m.totals)
    );
    return {
      meal_type: slot,
      actual: slotActual,
      planned: slotPlanned,
      logged_count: logs.filter((l) => l.meal_type === slot).length,
      planned_count: plannedMealsForDay.filter((m) => m.meal_type === slot).length,
    };
  });

  return {
    date,
    logs,
    totals: actualTotals,
    planned_vs_actual: {
      active_plan: activePlanInfo,
      planned_meals: plannedMealsForDay,
      planned_totals: plannedTotals,
      actual_totals: actualTotals,
      slot_comparison: slotComparison,
    },
  };
}

export async function createFoodLog(
  userId: string,
  input: {
    log_date: string;
    meal_type: MealType;
    food_id?: string | null;
    custom_food_id?: string | null;
    food_name?: string;
    quantity_g: number;
    measurement_type?: MeasurementType;
    calories?: number;
    protein_g?: number;
    carbs_g?: number;
    fat_g?: number;
    fibre_g?: number;
    sugar_g?: number | null;
    is_estimated?: boolean;
    source_type?: FoodSourceType;
    notes?: string | null;
  }
): Promise<FoodLogEntry> {
  const ref = await resolveFoodReference(
    userId,
    input.food_id,
    input.custom_food_id
  );

  let foodName = input.food_name?.trim() || '';
  let measurementType: MeasurementType = input.measurement_type || 'cooked';
  let macros: MacroValues = {
    calories: input.calories ?? 0,
    protein_g: input.protein_g ?? 0,
    carbs_g: input.carbs_g ?? 0,
    fat_g: input.fat_g ?? 0,
    fibre_g: input.fibre_g ?? 0,
    sugar_g: input.sugar_g ?? null,
  };
  let isEstimated = input.is_estimated ?? false;
  let sourceType: FoodSourceType = input.source_type || 'user_custom';

  if (ref) {
    foodName = foodName || ref.name;
    measurementType = input.measurement_type || ref.measurement_type;
    // Scale from reference unless user explicitly passed custom overridden calories
    if (input.calories === undefined) {
      macros = scaleMacros(ref, ref.reference_grams, input.quantity_g);
    }
    isEstimated = input.is_estimated ?? ref.is_estimated;
    sourceType = input.source_type ?? ref.source_type;
  }

  if (!foodName) {
    throw new AppError(400, 'Food name is required', 'BAD_REQUEST');
  }

  const res = await query(
    `INSERT INTO food_logs (
      user_id, log_date, meal_type, food_id, custom_food_id, food_name,
      quantity_g, measurement_type, calories, protein_g, carbs_g, fat_g,
      fibre_g, sugar_g, is_estimated, source_type, notes
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
    RETURNING *`,
    [
      userId,
      input.log_date,
      input.meal_type,
      input.food_id ?? null,
      input.custom_food_id ?? null,
      foodName,
      input.quantity_g,
      measurementType,
      macros.calories,
      macros.protein_g,
      macros.carbs_g,
      macros.fat_g,
      macros.fibre_g,
      macros.sugar_g ?? null,
      isEstimated,
      sourceType,
      input.notes?.trim() || null,
    ]
  );

  return mapFoodLog(res.rows[0]);
}

export async function updateFoodLog(
  userId: string,
  id: string,
  input: {
    meal_type?: MealType;
    quantity_g?: number;
    measurement_type?: MeasurementType;
    food_name?: string;
    calories?: number;
    protein_g?: number;
    carbs_g?: number;
    fat_g?: number;
    fibre_g?: number;
    sugar_g?: number | null;
    notes?: string | null;
  }
): Promise<FoodLogEntry> {
  const existing = await query(
    'SELECT * FROM food_logs WHERE id = $1 AND user_id = $2',
    [id, userId]
  );
  if (existing.rows.length === 0) {
    throw new AppError(404, 'Food log not found', 'NOT_FOUND');
  }
  const cur = mapFoodLog(existing.rows[0]);
  const nextQty = input.quantity_g ?? cur.quantity_g;

  let nextMacros: MacroValues = {
    calories: input.calories ?? cur.calories,
    protein_g: input.protein_g ?? cur.protein_g,
    carbs_g: input.carbs_g ?? cur.carbs_g,
    fat_g: input.fat_g ?? cur.fat_g,
    fibre_g: input.fibre_g ?? cur.fibre_g,
    sugar_g: input.sugar_g !== undefined ? input.sugar_g : cur.sugar_g,
  };

  // If quantity changed and explicit macros weren't supplied, scale cleanly!
  if (input.quantity_g !== undefined && input.calories === undefined) {
    const ref = await resolveFoodReference(
      userId,
      cur.food_id,
      cur.custom_food_id
    );
    if (ref) {
      nextMacros = scaleMacros(ref, ref.reference_grams, nextQty);
    } else if (cur.quantity_g > 0) {
      nextMacros = scaleMacros(cur, cur.quantity_g, nextQty);
    }
  }

  const res = await query(
    `UPDATE food_logs SET
      meal_type = $1,
      food_name = $2,
      quantity_g = $3,
      measurement_type = $4,
      calories = $5,
      protein_g = $6,
      carbs_g = $7,
      fat_g = $8,
      fibre_g = $9,
      sugar_g = $10,
      notes = $11,
      updated_at = NOW()
     WHERE id = $12 AND user_id = $13
     RETURNING *`,
    [
      input.meal_type ?? cur.meal_type,
      input.food_name?.trim() ?? cur.food_name,
      nextQty,
      input.measurement_type ?? cur.measurement_type,
      nextMacros.calories,
      nextMacros.protein_g,
      nextMacros.carbs_g,
      nextMacros.fat_g,
      nextMacros.fibre_g,
      nextMacros.sugar_g ?? null,
      input.notes !== undefined ? input.notes : cur.notes,
      id,
      userId,
    ]
  );
  return mapFoodLog(res.rows[0]);
}

export async function deleteFoodLog(userId: string, id: string): Promise<void> {
  const res = await query(
    'DELETE FROM food_logs WHERE id = $1 AND user_id = $2 RETURNING id',
    [id, userId]
  );
  if (res.rows.length === 0) {
    throw new AppError(404, 'Food log not found', 'NOT_FOUND');
  }
}

export async function copyFoodLogsFromDate(
  userId: string,
  input: {
    source_date: string;
    target_date: string;
    meal_type?: MealType;
  }
): Promise<FoodLogEntry[]> {
  const sourceLogs = await query(
    `SELECT * FROM food_logs
     WHERE user_id = $1 AND log_date = $2
     ${input.meal_type ? 'AND meal_type = $3' : ''}
     ORDER BY created_at ASC`,
    input.meal_type
      ? [userId, input.source_date, input.meal_type]
      : [userId, input.source_date]
  );

  if (sourceLogs.rows.length === 0) {
    throw new AppError(
      404,
      'No logged foods found on the selected source date.',
      'NO_SOURCE_LOGS'
    );
  }

  return withTransaction(async (tx) => {
    const inserted: FoodLogEntry[] = [];
    for (const row of sourceLogs.rows) {
      const res = await tx.query(
        `INSERT INTO food_logs (
          user_id, log_date, meal_type, food_id, custom_food_id, food_name,
          quantity_g, measurement_type, calories, protein_g, carbs_g, fat_g,
          fibre_g, sugar_g, is_estimated, source_type, notes
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
        RETURNING *`,
        [
          userId,
          input.target_date,
          row.meal_type,
          row.food_id,
          row.custom_food_id,
          row.food_name,
          row.quantity_g,
          row.measurement_type,
          row.calories,
          row.protein_g,
          row.carbs_g,
          row.fat_g,
          row.fibre_g,
          row.sugar_g,
          row.is_estimated,
          row.source_type,
          row.notes,
        ]
      );
      inserted.push(mapFoodLog(res.rows[0]));
    }
    return inserted;
  });
}

export async function logPlannedMealAsActual(
  userId: string,
  plannedMealId: string,
  targetDate: string
): Promise<FoodLogEntry[]> {
  const mealRes = await query(
    'SELECT * FROM planned_meals WHERE id = $1 AND user_id = $2',
    [plannedMealId, userId]
  );
  if (mealRes.rows.length === 0) {
    throw new AppError(404, 'Planned meal not found', 'NOT_FOUND');
  }
  const meal = mealRes.rows[0];

  const itemsRes = await query(
    'SELECT * FROM planned_food_items WHERE planned_meal_id = $1 ORDER BY sort_order ASC',
    [plannedMealId]
  );
  if (itemsRes.rows.length === 0) {
    throw new AppError(
      400,
      'This planned meal has no food items yet.',
      'EMPTY_MEAL'
    );
  }

  return withTransaction(async (tx) => {
    const created: FoodLogEntry[] = [];
    for (const item of itemsRes.rows) {
      const res = await tx.query(
        `INSERT INTO food_logs (
          user_id, log_date, meal_type, food_id, custom_food_id, food_name,
          quantity_g, measurement_type, calories, protein_g, carbs_g, fat_g,
          fibre_g, sugar_g, is_estimated, source_type, notes
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'standard_reference',$16)
        RETURNING *`,
        [
          userId,
          targetDate,
          meal.meal_type,
          item.food_id,
          item.custom_food_id,
          item.food_name,
          item.quantity_g,
          item.measurement_type,
          item.calories,
          item.protein_g,
          item.carbs_g,
          item.fat_g,
          item.fibre_g,
          item.sugar_g,
          item.is_estimated,
          `Logged from meal plan: ${meal.meal_name}`,
        ]
      );
      created.push(mapFoodLog(res.rows[0]));
    }
    return created;
  });
}

export async function listMealTemplates(userId: string): Promise<MealTemplate[]> {
  const tplRes = await query(
    'SELECT * FROM meal_templates WHERE user_id = $1 ORDER BY updated_at DESC',
    [userId]
  );
  if (tplRes.rows.length === 0) return [];
  const ids = tplRes.rows.map((r) => r.id);
  const itemsRes = await query(
    `SELECT * FROM meal_template_items
     WHERE template_id = ANY($1::uuid[])
     ORDER BY sort_order ASC`,
    [ids]
  );

  const byTpl = new Map<string, MealTemplateItem[]>();
  for (const row of itemsRes.rows) {
    const list = byTpl.get(row.template_id) || [];
    list.push({
      id: row.id,
      template_id: row.template_id,
      food_id: row.food_id || null,
      custom_food_id: row.custom_food_id || null,
      food_name: row.food_name,
      grocery_category: row.grocery_category,
      quantity_g: Number(row.quantity_g),
      measurement_type: row.measurement_type,
      calories: Number(row.calories),
      protein_g: Number(row.protein_g),
      carbs_g: Number(row.carbs_g),
      fat_g: Number(row.fat_g),
      fibre_g: Number(row.fibre_g),
      sugar_g:
        row.sugar_g !== null && row.sugar_g !== undefined
          ? Number(row.sugar_g)
          : null,
      sort_order: Number(row.sort_order),
    });
    byTpl.set(row.template_id, list);
  }

  return tplRes.rows.map((row) => {
    const items = byTpl.get(row.id) || [];
    return {
      id: row.id,
      user_id: row.user_id,
      name: row.name,
      meal_type: row.meal_type,
      cooking_instructions: row.cooking_instructions || null,
      notes: row.notes || null,
      items,
      totals: sumMacros(items),
      created_at: new Date(row.created_at).toISOString(),
      updated_at: new Date(row.updated_at).toISOString(),
    };
  });
}

export async function createMealTemplate(
  userId: string,
  input: {
    name: string;
    meal_type: MealType;
    cooking_instructions?: string | null;
    notes?: string | null;
    items: Array<{
      food_id?: string | null;
      custom_food_id?: string | null;
      food_name: string;
      grocery_category?: GroceryCategory;
      quantity_g: number;
      measurement_type: MeasurementType;
      calories: number;
      protein_g: number;
      carbs_g: number;
      fat_g: number;
      fibre_g: number;
      sugar_g?: number | null;
    }>;
  }
): Promise<MealTemplate> {
  if (!input.items || input.items.length === 0) {
    throw new AppError(
      400,
      'A meal template must contain at least one food item.',
      'EMPTY_TEMPLATE'
    );
  }

  const templateId = await withTransaction(async (tx) => {
    const tplRes = await tx.query<{ id: string }>(
      `INSERT INTO meal_templates (user_id, name, meal_type, cooking_instructions, notes)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id`,
      [
        userId,
        input.name.trim(),
        input.meal_type,
        input.cooking_instructions?.trim() || null,
        input.notes?.trim() || null,
      ]
    );
    const id = tplRes.rows[0].id;

    for (let i = 0; i < input.items.length; i++) {
      const item = input.items[i];
      await tx.query(
        `INSERT INTO meal_template_items (
          template_id, food_id, custom_food_id, food_name, grocery_category,
          quantity_g, measurement_type, calories, protein_g, carbs_g, fat_g,
          fibre_g, sugar_g, sort_order
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)`,
        [
          id,
          item.food_id ?? null,
          item.custom_food_id ?? null,
          item.food_name,
          item.grocery_category ?? 'Other',
          item.quantity_g,
          item.measurement_type,
          item.calories,
          item.protein_g,
          item.carbs_g,
          item.fat_g,
          item.fibre_g,
          item.sugar_g ?? null,
          i,
        ]
      );
    }
    return id;
  });

  const all = await listMealTemplates(userId);
  const created = all.find((t) => t.id === templateId);
  if (!created) throw new AppError(500, 'Failed to load template', 'INTERNAL');
  return created;
}

export async function applyMealTemplate(
  userId: string,
  templateId: string,
  input: { log_date: string; meal_type?: MealType }
): Promise<FoodLogEntry[]> {
  const templates = await listMealTemplates(userId);
  const tpl = templates.find((t) => t.id === templateId);
  if (!tpl) {
    throw new AppError(404, 'Meal template not found', 'NOT_FOUND');
  }

  return withTransaction(async (tx) => {
    const entries: FoodLogEntry[] = [];
    for (const item of tpl.items) {
      const res = await tx.query(
        `INSERT INTO food_logs (
          user_id, log_date, meal_type, food_id, custom_food_id, food_name,
          quantity_g, measurement_type, calories, protein_g, carbs_g, fat_g,
          fibre_g, sugar_g, is_estimated, source_type, notes
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,FALSE,'standard_reference',$15)
        RETURNING *`,
        [
          userId,
          input.log_date,
          input.meal_type ?? tpl.meal_type,
          item.food_id,
          item.custom_food_id,
          item.food_name,
          item.quantity_g,
          item.measurement_type,
          item.calories,
          item.protein_g,
          item.carbs_g,
          item.fat_g,
          item.fibre_g,
          item.sugar_g,
          `From template: ${tpl.name}`,
        ]
      );
      entries.push(mapFoodLog(res.rows[0]));
    }
    return entries;
  });
}

export async function deleteMealTemplate(
  userId: string,
  templateId: string
): Promise<void> {
  const res = await query(
    'DELETE FROM meal_templates WHERE id = $1 AND user_id = $2 RETURNING id',
    [templateId, userId]
  );
  if (res.rows.length === 0) {
    throw new AppError(404, 'Meal template not found', 'NOT_FOUND');
  }
}
