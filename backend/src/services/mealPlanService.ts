import { DbClient, query, withTransaction } from '../db/pool';
import { AppError } from '../middleware/errorHandler';
import { normalizeDateValue } from '../utils/date';
import { calculateWeeklyPlanSummary } from '../utils/nutrition';
import { getUserBundle } from './authService';
import { listMealTemplates, resolveFoodReference } from './foodService';
import {
  GroceryCategory,
  MealPlanMode,
  MealReplacementOption,
  MealType,
  MeasurementType,
  PlannedFoodItem,
  PlannedMeal,
  WeeklyMealPlan,
  scaleMacros,
  sumMacros,
} from '../../../shared/types';

function mapPlannedItem(row: any): PlannedFoodItem {
  return {
    id: row.id,
    planned_meal_id: row.planned_meal_id,
    food_id: row.food_id || null,
    custom_food_id: row.custom_food_id || null,
    food_name: row.food_name,
    grocery_category: row.grocery_category as GroceryCategory,
    quantity_g: Number(row.quantity_g),
    measurement_type: row.measurement_type as MeasurementType,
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
    sort_order: Number(row.sort_order || 0),
  };
}

async function hydratePlan(userId: string, planRow: any): Promise<WeeklyMealPlan> {
  const mealsRes = await query(
    `SELECT * FROM planned_meals
     WHERE plan_id = $1 AND user_id = $2
     ORDER BY day_of_week ASC, sort_order ASC, created_at ASC`,
    [planRow.id, userId]
  );

  let itemsByMeal = new Map<string, PlannedFoodItem[]>();
  if (mealsRes.rows.length > 0) {
    const mealIds = mealsRes.rows.map((m) => m.id);
    const itemsRes = await query(
      `SELECT * FROM planned_food_items
       WHERE planned_meal_id = ANY($1::uuid[])
       ORDER BY sort_order ASC, created_at ASC`,
      [mealIds]
    );
    for (const itemRow of itemsRes.rows) {
      const mapped = mapPlannedItem(itemRow);
      const list = itemsByMeal.get(mapped.planned_meal_id) || [];
      list.push(mapped);
      itemsByMeal.set(mapped.planned_meal_id, list);
    }
  }

  const meals: PlannedMeal[] = mealsRes.rows.map((m) => {
    const items = itemsByMeal.get(m.id) || [];
    return {
      id: m.id,
      plan_id: m.plan_id,
      day_of_week: Number(m.day_of_week),
      meal_type: m.meal_type as MealType,
      meal_name: m.meal_name,
      cooking_instructions: m.cooking_instructions || null,
      notes: m.notes || null,
      sort_order: Number(m.sort_order || 0),
      items,
      totals: sumMacros(items),
    };
  });

  const [{ profile, settings }, foodsRes] = await Promise.all([
    getUserBundle(userId),
    query('SELECT * FROM foods'),
  ]);

  const proteinFoods = foodsRes.rows.map((r) => ({
    id: r.id,
    name: r.name,
    grocery_category: r.grocery_category,
    measurement_type: r.measurement_type,
    reference_grams: Number(r.reference_grams),
    calories: Number(r.calories),
    protein_g: Number(r.protein_g),
    carbs_g: Number(r.carbs_g),
    fat_g: Number(r.fat_g),
    fibre_g: Number(r.fibre_g),
    dietary_tags: Array.isArray(r.dietary_tags) ? r.dietary_tags : ['vegetarian'],
  }));

  const summary = calculateWeeklyPlanSummary(
    planRow.mode as MealPlanMode,
    meals,
    settings,
    profile,
    proteinFoods
  );

  return {
    id: planRow.id,
    user_id: planRow.user_id,
    title: planRow.title,
    week_start_date: normalizeDateValue(planRow.week_start_date),
    mode: planRow.mode as MealPlanMode,
    notes: planRow.notes || null,
    is_active: Boolean(planRow.is_active),
    meals,
    summary,
    created_at: new Date(planRow.created_at).toISOString(),
    updated_at: new Date(planRow.updated_at).toISOString(),
  };
}

export async function listWeeklyPlans(userId: string): Promise<WeeklyMealPlan[]> {
  const res = await query(
    `SELECT * FROM weekly_meal_plans
     WHERE user_id = $1
     ORDER BY week_start_date DESC, created_at DESC`,
    [userId]
  );
  const plans: WeeklyMealPlan[] = [];
  for (const row of res.rows) {
    plans.push(await hydratePlan(userId, row));
  }
  return plans;
}

export async function getActiveWeeklyPlan(
  userId: string
): Promise<WeeklyMealPlan | null> {
  const res = await query(
    `SELECT * FROM weekly_meal_plans
     WHERE user_id = $1
     ORDER BY is_active DESC, week_start_date DESC, updated_at DESC
     LIMIT 1`,
    [userId]
  );
  if (res.rows.length === 0) return null;
  return hydratePlan(userId, res.rows[0]);
}

export async function getWeeklyPlanById(
  userId: string,
  planId: string
): Promise<WeeklyMealPlan> {
  const res = await query(
    'SELECT * FROM weekly_meal_plans WHERE id = $1 AND user_id = $2',
    [planId, userId]
  );
  if (res.rows.length === 0) {
    throw new AppError(404, 'Weekly meal plan not found', 'NOT_FOUND');
  }
  return hydratePlan(userId, res.rows[0]);
}

export async function createWeeklyPlan(
  userId: string,
  input: {
    title: string;
    week_start_date: string;
    mode?: MealPlanMode;
    notes?: string | null;
    copy_from_plan_id?: string | null;
    set_active?: boolean;
  }
): Promise<WeeklyMealPlan> {
  const setActive = input.set_active !== false;

  const newPlanId = await withTransaction(async (tx) => {
    if (setActive) {
      await tx.query(
        'UPDATE weekly_meal_plans SET is_active = FALSE WHERE user_id = $1',
        [userId]
      );
    }

    let sourcePlan: any = null;
    if (input.copy_from_plan_id) {
      const srcRes = await tx.query(
        'SELECT * FROM weekly_meal_plans WHERE id = $1 AND user_id = $2',
        [input.copy_from_plan_id, userId]
      );
      if (srcRes.rows.length === 0) {
        throw new AppError(404, 'Source weekly plan not found', 'NOT_FOUND');
      }
      sourcePlan = srcRes.rows[0];
    }

    const mode: MealPlanMode =
      input.mode ?? sourcePlan?.mode ?? 'same_every_day';

    const planRes = await tx.query<{ id: string }>(
      `INSERT INTO weekly_meal_plans (
        user_id, title, week_start_date, mode, notes, is_active
      ) VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id`,
      [
        userId,
        input.title.trim(),
        input.week_start_date,
        mode,
        input.notes?.trim() ?? sourcePlan?.notes ?? null,
        setActive,
      ]
    );
    const planId = planRes.rows[0].id;

    if (sourcePlan) {
      const srcMeals = await tx.query(
        'SELECT * FROM planned_meals WHERE plan_id = $1 ORDER BY day_of_week ASC, sort_order ASC',
        [sourcePlan.id]
      );
      for (const m of srcMeals.rows) {
        // Adapt day_of_week if user asked for different mode than source
        let targetDays: number[] = [Number(m.day_of_week)];
        if (sourcePlan.mode === 'same_every_day' && mode === 'custom_days') {
          if (Number(m.day_of_week) === 0) {
            targetDays = [1, 2, 3, 4, 5, 6, 7];
          }
        } else if (
          sourcePlan.mode === 'custom_days' &&
          mode === 'same_every_day'
        ) {
          if (Number(m.day_of_week) !== 1) continue;
          targetDays = [0];
        }

        const srcItems = await tx.query(
          'SELECT * FROM planned_food_items WHERE planned_meal_id = $1 ORDER BY sort_order ASC',
          [m.id]
        );

        for (const day of targetDays) {
          const newMealRes = await tx.query<{ id: string }>(
            `INSERT INTO planned_meals (
              plan_id, user_id, day_of_week, meal_type, meal_name,
              cooking_instructions, notes, sort_order
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
            RETURNING id`,
            [
              planId,
              userId,
              day,
              m.meal_type,
              m.meal_name,
              m.cooking_instructions,
              m.notes,
              m.sort_order,
            ]
          );
          const newMealId = newMealRes.rows[0].id;
          for (const item of srcItems.rows) {
            await tx.query(
              `INSERT INTO planned_food_items (
                planned_meal_id, user_id, food_id, custom_food_id, food_name,
                grocery_category, quantity_g, measurement_type, calories,
                protein_g, carbs_g, fat_g, fibre_g, sugar_g, is_estimated, sort_order
              ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
              [
                newMealId,
                userId,
                item.food_id,
                item.custom_food_id,
                item.food_name,
                item.grocery_category,
                item.quantity_g,
                item.measurement_type,
                item.calories,
                item.protein_g,
                item.carbs_g,
                item.fat_g,
                item.fibre_g,
                item.sugar_g,
                item.is_estimated,
                item.sort_order,
              ]
            );
          }
        }
      }
    }

    return planId;
  });

  return getWeeklyPlanById(userId, newPlanId);
}

export async function updateWeeklyPlan(
  userId: string,
  planId: string,
  input: {
    title?: string;
    week_start_date?: string;
    mode?: MealPlanMode;
    notes?: string | null;
    is_active?: boolean;
    source_day_for_all?: number;
  }
): Promise<WeeklyMealPlan> {
  await withTransaction(async (tx) => {
    const existingRes = await tx.query(
      'SELECT * FROM weekly_meal_plans WHERE id = $1 AND user_id = $2',
      [planId, userId]
    );
    if (existingRes.rows.length === 0) {
      throw new AppError(404, 'Weekly meal plan not found', 'NOT_FOUND');
    }
    const cur = existingRes.rows[0];

    if (input.is_active) {
      await tx.query(
        'UPDATE weekly_meal_plans SET is_active = FALSE WHERE user_id = $1',
        [userId]
      );
    }

    const nextMode = input.mode ?? cur.mode;

    if (cur.mode !== nextMode) {
      if (nextMode === 'custom_days') {
        const existingCustom = await tx.query<{ cnt: string }>(
          'SELECT COUNT(*)::text AS cnt FROM planned_meals WHERE plan_id = $1 AND day_of_week >= 1',
          [planId]
        );
        if (Number(existingCustom.rows[0]?.cnt || 0) === 0) {
          const sharedMeals = await tx.query(
            'SELECT * FROM planned_meals WHERE plan_id = $1 AND day_of_week = 0 ORDER BY sort_order ASC',
            [planId]
          );
          for (const m of sharedMeals.rows) {
            const itemsRes = await tx.query(
              'SELECT * FROM planned_food_items WHERE planned_meal_id = $1 ORDER BY sort_order ASC',
              [m.id]
            );
            for (let day = 1; day <= 7; day++) {
              const newMealRes = await tx.query<{ id: string }>(
                `INSERT INTO planned_meals (
                  plan_id, user_id, day_of_week, meal_type, meal_name,
                  cooking_instructions, notes, sort_order
                ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
                RETURNING id`,
                [
                  planId,
                  userId,
                  day,
                  m.meal_type,
                  m.meal_name,
                  m.cooking_instructions,
                  m.notes,
                  m.sort_order,
                ]
              );
              for (const item of itemsRes.rows) {
                await tx.query(
                  `INSERT INTO planned_food_items (
                    planned_meal_id, user_id, food_id, custom_food_id, food_name,
                    grocery_category, quantity_g, measurement_type, calories,
                    protein_g, carbs_g, fat_g, fibre_g, sugar_g, is_estimated, sort_order
                  ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
                  [
                    newMealRes.rows[0].id,
                    userId,
                    item.food_id,
                    item.custom_food_id,
                    item.food_name,
                    item.grocery_category,
                    item.quantity_g,
                    item.measurement_type,
                    item.calories,
                    item.protein_g,
                    item.carbs_g,
                    item.fat_g,
                    item.fibre_g,
                    item.sugar_g,
                    item.is_estimated,
                    item.sort_order,
                  ]
                );
              }
            }
          }
        }
      } else if (nextMode === 'same_every_day') {
        const sourceDay = input.source_day_for_all ?? 1;
        const srcMeals = await tx.query(
          'SELECT * FROM planned_meals WHERE plan_id = $1 AND day_of_week = $2 ORDER BY sort_order ASC',
          [planId, sourceDay]
        );
        if (srcMeals.rows.length > 0) {
          await tx.query(
            'DELETE FROM planned_meals WHERE plan_id = $1 AND day_of_week = 0',
            [planId]
          );
          for (const m of srcMeals.rows) {
            const itemsRes = await tx.query(
              'SELECT * FROM planned_food_items WHERE planned_meal_id = $1 ORDER BY sort_order ASC',
              [m.id]
            );
            const newMealRes = await tx.query<{ id: string }>(
              `INSERT INTO planned_meals (
                plan_id, user_id, day_of_week, meal_type, meal_name,
                cooking_instructions, notes, sort_order
              ) VALUES ($1,$2,0,$3,$4,$5,$6,$7)
              RETURNING id`,
              [
                planId,
                userId,
                m.meal_type,
                m.meal_name,
                m.cooking_instructions,
                m.notes,
                m.sort_order,
              ]
            );
            for (const item of itemsRes.rows) {
              await tx.query(
                `INSERT INTO planned_food_items (
                  planned_meal_id, user_id, food_id, custom_food_id, food_name,
                  grocery_category, quantity_g, measurement_type, calories,
                  protein_g, carbs_g, fat_g, fibre_g, sugar_g, is_estimated, sort_order
                ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
                [
                  newMealRes.rows[0].id,
                  userId,
                  item.food_id,
                  item.custom_food_id,
                  item.food_name,
                  item.grocery_category,
                  item.quantity_g,
                  item.measurement_type,
                  item.calories,
                  item.protein_g,
                  item.carbs_g,
                  item.fat_g,
                  item.fibre_g,
                  item.sugar_g,
                  item.is_estimated,
                  item.sort_order,
                ]
              );
            }
          }
        }
      }
    }

    await tx.query(
      `UPDATE weekly_meal_plans SET
        title = $1,
        week_start_date = $2,
        mode = $3,
        notes = $4,
        is_active = $5,
        updated_at = NOW()
       WHERE id = $6 AND user_id = $7`,
      [
        input.title?.trim() ?? cur.title,
        input.week_start_date ?? normalizeDateValue(cur.week_start_date),
        nextMode,
        input.notes !== undefined ? input.notes : cur.notes,
        input.is_active !== undefined ? input.is_active : cur.is_active,
        planId,
        userId,
      ]
    );
  });

  return getWeeklyPlanById(userId, planId);
}

export async function deleteWeeklyPlan(
  userId: string,
  planId: string
): Promise<void> {
  const res = await query(
    'DELETE FROM weekly_meal_plans WHERE id = $1 AND user_id = $2 RETURNING id',
    [planId, userId]
  );
  if (res.rows.length === 0) {
    throw new AppError(404, 'Weekly meal plan not found', 'NOT_FOUND');
  }
}

export interface PlanItemInput {
  food_id?: string | null;
  custom_food_id?: string | null;
  food_name?: string;
  grocery_category?: GroceryCategory;
  quantity_g: number;
  measurement_type?: MeasurementType;
  calories?: number;
  protein_g?: number;
  carbs_g?: number;
  fat_g?: number;
  fibre_g?: number;
  sugar_g?: number | null;
  is_estimated?: boolean;
}

async function resolvePlanItemPayload(
  userId: string,
  input: PlanItemInput,
  db?: DbClient
) {
  const ref = await resolveFoodReference(
    userId,
    input.food_id,
    input.custom_food_id,
    db
  );
  if (ref) {
    const macros =
      input.calories !== undefined
        ? {
            calories: input.calories,
            protein_g: input.protein_g ?? 0,
            carbs_g: input.carbs_g ?? 0,
            fat_g: input.fat_g ?? 0,
            fibre_g: input.fibre_g ?? 0,
            sugar_g: input.sugar_g ?? null,
          }
        : scaleMacros(ref, ref.reference_grams, input.quantity_g);

    return {
      food_id: ref.kind === 'standard' ? ref.id : null,
      custom_food_id: ref.kind === 'custom' ? ref.id : null,
      food_name: input.food_name?.trim() || ref.name,
      grocery_category: input.grocery_category || ref.grocery_category,
      quantity_g: input.quantity_g,
      measurement_type: input.measurement_type || ref.measurement_type,
      ...macros,
      is_estimated: input.is_estimated ?? ref.is_estimated,
    };
  }

  return {
    food_id: null,
    custom_food_id: null,
    food_name: input.food_name?.trim() || 'Custom Ingredient',
    grocery_category: input.grocery_category || 'Other',
    quantity_g: input.quantity_g,
    measurement_type: input.measurement_type || 'cooked',
    calories: input.calories ?? 0,
    protein_g: input.protein_g ?? 0,
    carbs_g: input.carbs_g ?? 0,
    fat_g: input.fat_g ?? 0,
    fibre_g: input.fibre_g ?? 0,
    sugar_g: input.sugar_g ?? null,
    is_estimated: input.is_estimated ?? false,
  };
}

export async function addPlannedMeal(
  userId: string,
  planId: string,
  input: {
    day_of_week: number;
    meal_type: MealType;
    meal_name: string;
    cooking_instructions?: string | null;
    notes?: string | null;
    items?: PlanItemInput[];
  }
): Promise<WeeklyMealPlan> {
  const planCheck = await query(
    'SELECT id FROM weekly_meal_plans WHERE id = $1 AND user_id = $2',
    [planId, userId]
  );
  if (planCheck.rows.length === 0) {
    throw new AppError(404, 'Weekly meal plan not found', 'NOT_FOUND');
  }

  const slotOrder: Record<MealType, number> = {
    breakfast: 1,
    lunch: 2,
    snack: 3,
    dinner: 4,
  };

  await withTransaction(async (tx) => {
    const mealRes = await tx.query<{ id: string }>(
      `INSERT INTO planned_meals (
        plan_id, user_id, day_of_week, meal_type, meal_name,
        cooking_instructions, notes, sort_order
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
      RETURNING id`,
      [
        planId,
        userId,
        input.day_of_week,
        input.meal_type,
        input.meal_name.trim(),
        input.cooking_instructions?.trim() || null,
        input.notes?.trim() || null,
        slotOrder[input.meal_type] ?? 5,
      ]
    );
    const mealId = mealRes.rows[0].id;

    if (input.items && input.items.length > 0) {
      for (let i = 0; i < input.items.length; i++) {
        const resolved = await resolvePlanItemPayload(userId, input.items[i], tx);
        await tx.query(
          `INSERT INTO planned_food_items (
            planned_meal_id, user_id, food_id, custom_food_id, food_name,
            grocery_category, quantity_g, measurement_type, calories,
            protein_g, carbs_g, fat_g, fibre_g, sugar_g, is_estimated, sort_order
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
          [
            mealId,
            userId,
            resolved.food_id,
            resolved.custom_food_id,
            resolved.food_name,
            resolved.grocery_category,
            resolved.quantity_g,
            resolved.measurement_type,
            resolved.calories,
            resolved.protein_g,
            resolved.carbs_g,
            resolved.fat_g,
            resolved.fibre_g,
            resolved.sugar_g ?? null,
            resolved.is_estimated,
            i,
          ]
        );
      }
    }

    await tx.query('UPDATE weekly_meal_plans SET updated_at = NOW() WHERE id = $1', [
      planId,
    ]);
  });

  return getWeeklyPlanById(userId, planId);
}

export async function updatePlannedMeal(
  userId: string,
  planId: string,
  mealId: string,
  input: {
    meal_type?: MealType;
    meal_name?: string;
    cooking_instructions?: string | null;
    notes?: string | null;
  }
): Promise<WeeklyMealPlan> {
  const existing = await query(
    'SELECT * FROM planned_meals WHERE id = $1 AND plan_id = $2 AND user_id = $3',
    [mealId, planId, userId]
  );
  if (existing.rows.length === 0) {
    throw new AppError(404, 'Planned meal not found', 'NOT_FOUND');
  }
  const cur = existing.rows[0];
  await query(
    `UPDATE planned_meals SET
      meal_type = $1,
      meal_name = $2,
      cooking_instructions = $3,
      notes = $4,
      updated_at = NOW()
     WHERE id = $5 AND user_id = $6`,
    [
      input.meal_type ?? cur.meal_type,
      input.meal_name?.trim() ?? cur.meal_name,
      input.cooking_instructions !== undefined
        ? input.cooking_instructions
        : cur.cooking_instructions,
      input.notes !== undefined ? input.notes : cur.notes,
      mealId,
      userId,
    ]
  );
  await query('UPDATE weekly_meal_plans SET updated_at = NOW() WHERE id = $1', [
    planId,
  ]);
  return getWeeklyPlanById(userId, planId);
}

export async function deletePlannedMeal(
  userId: string,
  planId: string,
  mealId: string
): Promise<WeeklyMealPlan> {
  const res = await query(
    'DELETE FROM planned_meals WHERE id = $1 AND plan_id = $2 AND user_id = $3 RETURNING id',
    [mealId, planId, userId]
  );
  if (res.rows.length === 0) {
    throw new AppError(404, 'Planned meal not found', 'NOT_FOUND');
  }
  await query('UPDATE weekly_meal_plans SET updated_at = NOW() WHERE id = $1', [
    planId,
  ]);
  return getWeeklyPlanById(userId, planId);
}

export async function addPlannedFoodItem(
  userId: string,
  planId: string,
  mealId: string,
  input: PlanItemInput
): Promise<WeeklyMealPlan> {
  const mealCheck = await query(
    'SELECT id FROM planned_meals WHERE id = $1 AND plan_id = $2 AND user_id = $3',
    [mealId, planId, userId]
  );
  if (mealCheck.rows.length === 0) {
    throw new AppError(404, 'Planned meal not found', 'NOT_FOUND');
  }
  const resolved = await resolvePlanItemPayload(userId, input);
  const countRes = await query<{ cnt: string }>(
    'SELECT COUNT(*)::text AS cnt FROM planned_food_items WHERE planned_meal_id = $1',
    [mealId]
  );
  const sortOrder = Number(countRes.rows[0]?.cnt || 0);

  await query(
    `INSERT INTO planned_food_items (
      planned_meal_id, user_id, food_id, custom_food_id, food_name,
      grocery_category, quantity_g, measurement_type, calories,
      protein_g, carbs_g, fat_g, fibre_g, sugar_g, is_estimated, sort_order
    ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
    [
      mealId,
      userId,
      resolved.food_id,
      resolved.custom_food_id,
      resolved.food_name,
      resolved.grocery_category,
      resolved.quantity_g,
      resolved.measurement_type,
      resolved.calories,
      resolved.protein_g,
      resolved.carbs_g,
      resolved.fat_g,
      resolved.fibre_g,
      resolved.sugar_g ?? null,
      resolved.is_estimated,
      sortOrder,
    ]
  );
  await query('UPDATE weekly_meal_plans SET updated_at = NOW() WHERE id = $1', [
    planId,
  ]);
  return getWeeklyPlanById(userId, planId);
}

export async function updatePlannedFoodItem(
  userId: string,
  planId: string,
  mealId: string,
  itemId: string,
  input: Partial<PlanItemInput>
): Promise<WeeklyMealPlan> {
  const existing = await query(
    `SELECT pfi.* FROM planned_food_items pfi
     JOIN planned_meals pm ON pm.id = pfi.planned_meal_id
     WHERE pfi.id = $1 AND pm.id = $2 AND pm.plan_id = $3 AND pfi.user_id = $4`,
    [itemId, mealId, planId, userId]
  );
  if (existing.rows.length === 0) {
    throw new AppError(404, 'Planned food item not found', 'NOT_FOUND');
  }
  const cur = mapPlannedItem(existing.rows[0]);

  const replacingFood =
    input.food_id !== undefined || input.custom_food_id !== undefined;

  let resolved: any = {
    food_id: cur.food_id,
    custom_food_id: cur.custom_food_id,
    food_name: input.food_name?.trim() ?? cur.food_name,
    grocery_category: input.grocery_category ?? cur.grocery_category,
    quantity_g: input.quantity_g ?? cur.quantity_g,
    measurement_type: input.measurement_type ?? cur.measurement_type,
    calories: input.calories ?? cur.calories,
    protein_g: input.protein_g ?? cur.protein_g,
    carbs_g: input.carbs_g ?? cur.carbs_g,
    fat_g: input.fat_g ?? cur.fat_g,
    fibre_g: input.fibre_g ?? cur.fibre_g,
    sugar_g: input.sugar_g !== undefined ? input.sugar_g : cur.sugar_g,
    is_estimated: input.is_estimated ?? cur.is_estimated,
  };

  if (replacingFood) {
    resolved = await resolvePlanItemPayload(userId, {
      food_id: input.food_id,
      custom_food_id: input.custom_food_id,
      quantity_g: input.quantity_g ?? cur.quantity_g,
      measurement_type: input.measurement_type,
      calories: input.calories,
      protein_g: input.protein_g,
      carbs_g: input.carbs_g,
      fat_g: input.fat_g,
      fibre_g: input.fibre_g,
      sugar_g: input.sugar_g,
    });
  } else if (input.quantity_g !== undefined && input.calories === undefined) {
    const ref = await resolveFoodReference(
      userId,
      cur.food_id,
      cur.custom_food_id
    );
    const scaled = ref
      ? scaleMacros(ref, ref.reference_grams, input.quantity_g)
      : scaleMacros(cur, cur.quantity_g || 100, input.quantity_g);
    resolved = { ...resolved, ...scaled };
  }

  await query(
    `UPDATE planned_food_items SET
      food_id = $1,
      custom_food_id = $2,
      food_name = $3,
      grocery_category = $4,
      quantity_g = $5,
      measurement_type = $6,
      calories = $7,
      protein_g = $8,
      carbs_g = $9,
      fat_g = $10,
      fibre_g = $11,
      sugar_g = $12,
      is_estimated = $13,
      updated_at = NOW()
     WHERE id = $14 AND user_id = $15`,
    [
      resolved.food_id,
      resolved.custom_food_id,
      resolved.food_name,
      resolved.grocery_category,
      resolved.quantity_g,
      resolved.measurement_type,
      resolved.calories,
      resolved.protein_g,
      resolved.carbs_g,
      resolved.fat_g,
      resolved.fibre_g,
      resolved.sugar_g ?? null,
      resolved.is_estimated,
      itemId,
      userId,
    ]
  );
  await query('UPDATE weekly_meal_plans SET updated_at = NOW() WHERE id = $1', [
    planId,
  ]);
  return getWeeklyPlanById(userId, planId);
}

export async function deletePlannedFoodItem(
  userId: string,
  planId: string,
  mealId: string,
  itemId: string
): Promise<WeeklyMealPlan> {
  const res = await query(
    `DELETE FROM planned_food_items
     WHERE id = $1 AND planned_meal_id = $2 AND user_id = $3
     RETURNING id`,
    [itemId, mealId, userId]
  );
  if (res.rows.length === 0) {
    throw new AppError(404, 'Planned food item not found', 'NOT_FOUND');
  }
  await query('UPDATE weekly_meal_plans SET updated_at = NOW() WHERE id = $1', [
    planId,
  ]);
  return getWeeklyPlanById(userId, planId);
}

export async function copyMealsBetweenDays(
  userId: string,
  planId: string,
  input: {
    source_day: number;
    target_days: number[];
    meal_id?: string;
    replace_existing?: boolean;
  }
): Promise<WeeklyMealPlan> {
  const planCheck = await query(
    'SELECT * FROM weekly_meal_plans WHERE id = $1 AND user_id = $2',
    [planId, userId]
  );
  if (planCheck.rows.length === 0) {
    throw new AppError(404, 'Weekly meal plan not found', 'NOT_FOUND');
  }

  await withTransaction(async (tx) => {
    const srcMealsRes = input.meal_id
      ? await tx.query(
          'SELECT * FROM planned_meals WHERE id = $1 AND plan_id = $2 AND user_id = $3',
          [input.meal_id, planId, userId]
        )
      : await tx.query(
          'SELECT * FROM planned_meals WHERE plan_id = $1 AND user_id = $2 AND day_of_week = $3 ORDER BY sort_order ASC',
          [planId, userId, input.source_day]
        );

    if (srcMealsRes.rows.length === 0) {
      throw new AppError(404, 'No meals to copy from source day', 'NO_SOURCE_MEALS');
    }

    for (const targetDay of input.target_days) {
      if (targetDay === input.source_day) continue;
      if (input.replace_existing && !input.meal_id) {
        await tx.query(
          'DELETE FROM planned_meals WHERE plan_id = $1 AND user_id = $2 AND day_of_week = $3',
          [planId, userId, targetDay]
        );
      }

      for (const m of srcMealsRes.rows) {
        const itemsRes = await tx.query(
          'SELECT * FROM planned_food_items WHERE planned_meal_id = $1 ORDER BY sort_order ASC',
          [m.id]
        );
        const newMealRes = await tx.query<{ id: string }>(
          `INSERT INTO planned_meals (
            plan_id, user_id, day_of_week, meal_type, meal_name,
            cooking_instructions, notes, sort_order
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
          RETURNING id`,
          [
            planId,
            userId,
            targetDay,
            m.meal_type,
            m.meal_name,
            m.cooking_instructions,
            m.notes,
            m.sort_order,
          ]
        );
        for (const item of itemsRes.rows) {
          await tx.query(
            `INSERT INTO planned_food_items (
              planned_meal_id, user_id, food_id, custom_food_id, food_name,
              grocery_category, quantity_g, measurement_type, calories,
              protein_g, carbs_g, fat_g, fibre_g, sugar_g, is_estimated, sort_order
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
            [
              newMealRes.rows[0].id,
              userId,
              item.food_id,
              item.custom_food_id,
              item.food_name,
              item.grocery_category,
              item.quantity_g,
              item.measurement_type,
              item.calories,
              item.protein_g,
              item.carbs_g,
              item.fat_g,
              item.fibre_g,
              item.sugar_g,
              item.is_estimated,
              item.sort_order,
            ]
          );
        }
      }
    }

    await tx.query('UPDATE weekly_meal_plans SET updated_at = NOW() WHERE id = $1', [
      planId,
    ]);
  });

  return getWeeklyPlanById(userId, planId);
}

interface PresetComboDef {
  id: string;
  meal_name: string;
  meal_types: MealType[];
  description: string;
  cooking_instructions: string;
  ingredients: Array<{ slug: string; quantity_g: number }>;
}

const PRESET_MEAL_COMBOS: PresetComboDef[] = [
  {
    id: 'preset-besan-cheela-curd',
    meal_name: 'Besan & Palak Cheela with Curd',
    meal_types: ['breakfast', 'dinner'],
    description: 'Savory chickpea-flour pancakes with spinach and cooling curd.',
    cooking_instructions:
      'Whisk besan with chopped palak, spices, and water. Cook on tawa with 1 tsp oil and serve with curd.',
    ingredients: [
      { slug: 'besan-raw', quantity_g: 70 },
      { slug: 'spinach-palak-raw', quantity_g: 60 },
      { slug: 'curd-dahi', quantity_g: 150 },
      { slug: 'cooking-oil-ghee', quantity_g: 5 },
    ],
  },
  {
    id: 'preset-moong-cheela-yogurt',
    meal_name: 'Moong Dal Cheela & Greek Yogurt',
    meal_types: ['breakfast', 'lunch', 'dinner'],
    description: 'High-protein savory lentil crepes paired with strained yogurt.',
    cooking_instructions:
      'Soak yellow moong dal, blend smooth with ginger & cumin, roast lightly, serve with Greek yogurt.',
    ingredients: [
      { slug: 'moong-dal-raw', quantity_g: 70 },
      { slug: 'greek-yogurt-plain', quantity_g: 120 },
      { slug: 'cooking-oil-ghee', quantity_g: 5 },
    ],
  },
  {
    id: 'preset-oats-chia-bowl',
    meal_name: 'Protein Oats, Chia & Almond Bowl',
    meal_types: ['breakfast'],
    description: 'Warm rolled oats cooked in milk with chia seeds, almonds, and banana.',
    cooking_instructions:
      'Simmer rolled oats in toned milk for 5 min; top with chia seeds, almonds, and sliced banana.',
    ingredients: [
      { slug: 'rolled-oats-raw', quantity_g: 50 },
      { slug: 'toned-milk', quantity_g: 200 },
      { slug: 'chia-seeds', quantity_g: 12 },
      { slug: 'almonds-raw', quantity_g: 15 },
      { slug: 'banana-raw', quantity_g: 80 },
    ],
  },
  {
    id: 'preset-idli-roasted-chana',
    meal_name: 'Steamed Idli & Roasted Chana Bowl',
    meal_types: ['breakfast', 'snack'],
    description: 'Light fermented steamed idlis balanced with protein-rich roasted chana.',
    cooking_instructions: 'Steam idlis and serve alongside spiced roasted chana chutney or side.',
    ingredients: [
      { slug: 'idli-steamed', quantity_g: 180 },
      { slug: 'roasted-chana', quantity_g: 35 },
      { slug: 'cucumber-raw', quantity_g: 80 },
    ],
  },
  {
    id: 'preset-jowar-paneer-plate',
    meal_name: 'Jowar Bhakri, Stir-Fried Paneer & Veg',
    meal_types: ['lunch', 'dinner'],
    description: 'Wholesome millet bhakri with sautéed paneer and mixed vegetables.',
    cooking_instructions:
      'Make soft jowar bhakri; sauté cubed paneer with mixed vegetables in 1 tsp oil.',
    ingredients: [
      { slug: 'jowar-flour-raw', quantity_g: 65 },
      { slug: 'paneer-fresh', quantity_g: 100 },
      { slug: 'mixed-vegetables-raw', quantity_g: 150 },
      { slug: 'cooking-oil-ghee', quantity_g: 5 },
    ],
  },
  {
    id: 'preset-dal-rice-curd',
    meal_name: 'Toor Dal, Steamed Rice & Cucumber Salad',
    meal_types: ['lunch', 'dinner'],
    description: 'Classic comforting Indian vegetarian bowl with balanced fibre and carbs.',
    cooking_instructions:
      'Pressure cook toor dal with turmeric and light tadka; serve with steamed rice, curd, and cucumber.',
    ingredients: [
      { slug: 'toor-dal-raw', quantity_g: 50 },
      { slug: 'rice-white-cooked', quantity_g: 180 },
      { slug: 'curd-dahi', quantity_g: 100 },
      { slug: 'cucumber-raw', quantity_g: 100 },
      { slug: 'cooking-oil-ghee', quantity_g: 5 },
    ],
  },
  {
    id: 'preset-rajma-rice-bowl',
    meal_name: 'Home-Style Rajma, Brown Rice & Tomato Salad',
    meal_types: ['lunch', 'dinner'],
    description: 'Hearty kidney bean bowl rich in plant protein and slow-release fibre.',
    cooking_instructions:
      'Simmer soaked rajma in tomato-spice gravy; pair with steamed brown rice.',
    ingredients: [
      { slug: 'rajma-raw', quantity_g: 55 },
      { slug: 'rice-brown-cooked', quantity_g: 160 },
      { slug: 'tomato-raw', quantity_g: 100 },
      { slug: 'cooking-oil-ghee', quantity_g: 5 },
    ],
  },
  {
    id: 'preset-tofu-soya-bhagar',
    meal_name: 'Tofu & Soya Bhurji with Bhagar Millet',
    meal_types: ['lunch', 'dinner'],
    description: 'Vegan ultra-high-protein meal with barnyard millet and broccoli.',
    cooking_instructions:
      'Crumble firm tofu and boiled soya chunks with spices and broccoli; serve with cooked bhagar.',
    ingredients: [
      { slug: 'tofu-firm', quantity_g: 100 },
      { slug: 'soya-chunks-dry', quantity_g: 30 },
      { slug: 'bhagar-raw', quantity_g: 50 },
      { slug: 'broccoli-raw', quantity_g: 100 },
      { slug: 'cooking-oil-ghee', quantity_g: 5 },
    ],
  },
  {
    id: 'preset-chole-bajra-roti',
    meal_name: 'Chole Masala & Bajra Roti',
    meal_types: ['lunch', 'dinner'],
    description: 'Earthy pearl millet roti with protein-packed boiled chickpeas.',
    cooking_instructions:
      'Cook chickpeas with tomatoes and spices; serve with freshly rolled bajra roti.',
    ingredients: [
      { slug: 'chole-cooked', quantity_g: 160 },
      { slug: 'bajra-flour-raw', quantity_g: 60 },
      { slug: 'tomato-raw', quantity_g: 80 },
      { slug: 'cooking-oil-ghee', quantity_g: 5 },
    ],
  },
  {
    id: 'preset-yogurt-fruit-seeds',
    meal_name: 'Greek Yogurt, Pomegranate & Pumpkin Seeds',
    meal_types: ['snack', 'breakfast'],
    description: 'Refreshing protein snack with crunchy seeds and antioxidants.',
    cooking_instructions: 'Top chilled Greek yogurt with pomegranate arils and pumpkin seeds.',
    ingredients: [
      { slug: 'greek-yogurt-plain', quantity_g: 150 },
      { slug: 'pomegranate-raw', quantity_g: 80 },
      { slug: 'pumpkin-seeds', quantity_g: 15 },
    ],
  },
  {
    id: 'preset-sprouts-chana-chaat',
    meal_name: 'Steamed Sprouts, Roasted Chana & Guava',
    meal_types: ['snack'],
    description: 'High-fibre, plant-based evening snack with bright crunch.',
    cooking_instructions:
      'Toss steamed sprouts with diced tomato, cucumber, lemon juice, and roasted chana.',
    ingredients: [
      { slug: 'sprouts-steamed', quantity_g: 120 },
      { slug: 'roasted-chana', quantity_g: 30 },
      { slug: 'guava-raw', quantity_g: 100 },
    ],
  },
];

export async function getMealReplacements(
  userId: string,
  planId: string,
  mealId: string
): Promise<MealReplacementOption[]> {
  const mealRes = await query(
    'SELECT * FROM planned_meals WHERE id = $1 AND plan_id = $2 AND user_id = $3',
    [mealId, planId, userId]
  );
  if (mealRes.rows.length === 0) {
    throw new AppError(404, 'Planned meal not found', 'NOT_FOUND');
  }
  const currentMeal = mealRes.rows[0];
  const currentNameLower = String(currentMeal.meal_name || '').toLowerCase();

  const [{ profile }, foodsRes, templates] = await Promise.all([
    getUserBundle(userId),
    query('SELECT * FROM foods'),
    listMealTemplates(userId),
  ]);

  const exclusions = (profile.food_exclusions || []).map((s) =>
    s.toLowerCase().trim()
  );
  const isVegan = profile.dietary_preference === 'vegan';

  const foodsBySlug = new Map<string, any>();
  for (const r of foodsRes.rows) {
    foodsBySlug.set(r.slug, r);
  }

  const options: MealReplacementOption[] = [];

  // 1. Saved user meal templates matching or useful for swap
  for (const tpl of templates) {
    const blocked = tpl.items.some((item) =>
      exclusions.some((ex) => ex && item.food_name.toLowerCase().includes(ex))
    );
    if (blocked) continue;
    if (tpl.name.toLowerCase() === currentNameLower) continue;

    options.push({
      id: `tpl:${tpl.id}`,
      source: 'template',
      meal_name: tpl.name,
      meal_type: currentMeal.meal_type,
      cooking_instructions: tpl.cooking_instructions,
      items: tpl.items.map((item) => ({
        food_id: item.food_id,
        custom_food_id: item.custom_food_id,
        food_name: item.food_name,
        grocery_category: item.grocery_category,
        quantity_g: item.quantity_g,
        measurement_type: item.measurement_type,
        calories: item.calories,
        protein_g: item.protein_g,
        carbs_g: item.carbs_g,
        fat_g: item.fat_g,
        fibre_g: item.fibre_g,
        sugar_g: item.sugar_g,
        is_estimated: false,
      })),
      totals: tpl.totals,
      description: `Your saved ${tpl.meal_type} template (${tpl.items.length} items).`,
    });
  }

  // 2. Curated Indian vegetarian combos from food DB
  for (const combo of PRESET_MEAL_COMBOS) {
    if (!combo.meal_types.includes(currentMeal.meal_type)) continue;
    if (combo.meal_name.toLowerCase() === currentNameLower) continue;

    const resolvedItems: MealReplacementOption['items'] = [];
    let isAllowed = true;

    for (const ing of combo.ingredients) {
      const f = foodsBySlug.get(ing.slug);
      if (!f) {
        isAllowed = false;
        break;
      }
      const tags: string[] = Array.isArray(f.dietary_tags)
        ? f.dietary_tags
        : ['vegetarian'];
      if (isVegan && !tags.includes('vegan')) {
        isAllowed = false;
        break;
      }
      if (
        exclusions.some(
          (ex) =>
            ex &&
            (f.name.toLowerCase().includes(ex) ||
              combo.meal_name.toLowerCase().includes(ex))
        )
      ) {
        isAllowed = false;
        break;
      }
      const scaled = scaleMacros(
        {
          calories: Number(f.calories),
          protein_g: Number(f.protein_g),
          carbs_g: Number(f.carbs_g),
          fat_g: Number(f.fat_g),
          fibre_g: Number(f.fibre_g),
          sugar_g:
            f.sugar_g !== null && f.sugar_g !== undefined
              ? Number(f.sugar_g)
              : null,
        },
        Number(f.reference_grams),
        ing.quantity_g
      );
      resolvedItems.push({
        food_id: f.id,
        custom_food_id: null,
        food_name: f.name,
        grocery_category: f.grocery_category,
        quantity_g: ing.quantity_g,
        measurement_type: f.measurement_type,
        calories: scaled.calories,
        protein_g: scaled.protein_g,
        carbs_g: scaled.carbs_g,
        fat_g: scaled.fat_g,
        fibre_g: scaled.fibre_g,
        sugar_g: scaled.sugar_g ?? null,
        is_estimated: Boolean(f.is_estimated),
      });
    }

    if (!isAllowed || resolvedItems.length === 0) continue;

    options.push({
      id: combo.id,
      source: 'preset',
      meal_name: combo.meal_name,
      meal_type: currentMeal.meal_type,
      cooking_instructions: combo.cooking_instructions,
      items: resolvedItems,
      totals: sumMacros(resolvedItems),
      description: combo.description,
    });
  }

  return options;
}

export async function replacePlannedMeal(
  userId: string,
  planId: string,
  mealId: string,
  replacement: {
    meal_name: string;
    cooking_instructions?: string | null;
    notes?: string | null;
    items: PlanItemInput[];
  }
): Promise<WeeklyMealPlan> {
  const existing = await query(
    'SELECT * FROM planned_meals WHERE id = $1 AND plan_id = $2 AND user_id = $3',
    [mealId, planId, userId]
  );
  if (existing.rows.length === 0) {
    throw new AppError(404, 'Planned meal not found', 'NOT_FOUND');
  }

  await withTransaction(async (tx) => {
    await tx.query(
      `UPDATE planned_meals SET
        meal_name = $1,
        cooking_instructions = $2,
        notes = $3,
        updated_at = NOW()
       WHERE id = $4 AND user_id = $5`,
      [
        replacement.meal_name.trim(),
        replacement.cooking_instructions?.trim() || null,
        replacement.notes?.trim() || null,
        mealId,
        userId,
      ]
    );
    await tx.query(
      'DELETE FROM planned_food_items WHERE planned_meal_id = $1 AND user_id = $2',
      [mealId, userId]
    );

    for (let i = 0; i < replacement.items.length; i++) {
      const resolved = await resolvePlanItemPayload(userId, replacement.items[i], tx);
      await tx.query(
        `INSERT INTO planned_food_items (
          planned_meal_id, user_id, food_id, custom_food_id, food_name,
          grocery_category, quantity_g, measurement_type, calories,
          protein_g, carbs_g, fat_g, fibre_g, sugar_g, is_estimated, sort_order
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)`,
        [
          mealId,
          userId,
          resolved.food_id,
          resolved.custom_food_id,
          resolved.food_name,
          resolved.grocery_category,
          resolved.quantity_g,
          resolved.measurement_type,
          resolved.calories,
          resolved.protein_g,
          resolved.carbs_g,
          resolved.fat_g,
          resolved.fibre_g,
          resolved.sugar_g ?? null,
          resolved.is_estimated,
          i,
        ]
      );
    }

    await tx.query('UPDATE weekly_meal_plans SET updated_at = NOW() WHERE id = $1', [
      planId,
    ]);
  });

  return getWeeklyPlanById(userId, planId);
}
