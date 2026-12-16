import { query, withTransaction } from '../db/pool';
import { AppError } from '../middleware/errorHandler';
import { normalizeDateValue } from '../utils/date';
import {
  GroceryCategory,
  GroceryItem,
  GroceryList,
} from '../../../shared/types';
import { getWeeklyPlanById } from './mealPlanService';

function mapGroceryItem(row: any): GroceryItem {
  return {
    id: row.id,
    grocery_list_id: row.grocery_list_id,
    item_name: row.item_name,
    category: row.category as GroceryCategory,
    quantity_value: Number(row.quantity_value),
    unit: row.unit,
    is_purchased: Boolean(row.is_purchased),
    is_manual: Boolean(row.is_manual),
    notes: row.notes || null,
    created_at: new Date(row.created_at).toISOString(),
    updated_at: new Date(row.updated_at).toISOString(),
  };
}

export async function listGroceryLists(userId: string): Promise<GroceryList[]> {
  const listsRes = await query(
    `SELECT * FROM grocery_lists
     WHERE user_id = $1
     ORDER BY updated_at DESC, created_at DESC`,
    [userId]
  );
  if (listsRes.rows.length === 0) return [];
  const ids = listsRes.rows.map((l) => l.id);
  const itemsRes = await query(
    `SELECT * FROM grocery_items
     WHERE grocery_list_id = ANY($1::uuid[])
     ORDER BY is_purchased ASC, category ASC, item_name ASC`,
    [ids]
  );

  const byList = new Map<string, GroceryItem[]>();
  for (const r of itemsRes.rows) {
    const item = mapGroceryItem(r);
    const list = byList.get(item.grocery_list_id) || [];
    list.push(item);
    byList.set(item.grocery_list_id, list);
  }

  return listsRes.rows.map((row) => ({
    id: row.id,
    user_id: row.user_id,
    plan_id: row.plan_id || null,
    title: row.title,
    week_start_date: row.week_start_date
      ? normalizeDateValue(row.week_start_date)
      : null,
    items: byList.get(row.id) || [],
    created_at: new Date(row.created_at).toISOString(),
    updated_at: new Date(row.updated_at).toISOString(),
  }));
}

export async function getGroceryListById(
  userId: string,
  listId: string
): Promise<GroceryList> {
  const res = await query(
    'SELECT * FROM grocery_lists WHERE id = $1 AND user_id = $2',
    [listId, userId]
  );
  if (res.rows.length === 0) {
    throw new AppError(404, 'Grocery list not found', 'NOT_FOUND');
  }
  const row = res.rows[0];
  const itemsRes = await query(
    `SELECT * FROM grocery_items
     WHERE grocery_list_id = $1 AND user_id = $2
     ORDER BY is_purchased ASC, category ASC, item_name ASC`,
    [listId, userId]
  );

  return {
    id: row.id,
    user_id: row.user_id,
    plan_id: row.plan_id || null,
    title: row.title,
    week_start_date: row.week_start_date
      ? normalizeDateValue(row.week_start_date)
      : null,
    items: itemsRes.rows.map(mapGroceryItem),
    created_at: new Date(row.created_at).toISOString(),
    updated_at: new Date(row.updated_at).toISOString(),
  };
}

export async function generateGroceryListFromPlan(
  userId: string,
  planId: string
): Promise<GroceryList> {
  const plan = await getWeeklyPlanById(userId, planId);

  // Aggregate ingredients across the 7 days
  const aggregated = new Map<
    string,
    {
      item_name: string;
      category: GroceryCategory;
      quantity_value: number;
      unit: string;
    }
  >();

  const multiplier = plan.mode === 'same_every_day' ? 7 : 1;

  for (const meal of plan.meals) {
    if (plan.mode === 'same_every_day' && meal.day_of_week !== 0) continue;
    if (plan.mode === 'custom_days' && meal.day_of_week < 1) continue;

    for (const item of meal.items) {
      const normalizedName = item.food_name.trim();
      const key = `${normalizedName.toLowerCase()}::${item.grocery_category}`;
      const existing = aggregated.get(key);
      const addedGrams = Math.round(item.quantity_g * multiplier * 10) / 10;

      if (existing) {
        existing.quantity_value =
          Math.round((existing.quantity_value + addedGrams) * 10) / 10;
      } else {
        aggregated.set(key, {
          item_name: normalizedName,
          category: item.grocery_category || 'Other',
          quantity_value: addedGrams,
          unit: 'g',
        });
      }
    }
  }

  const listId = await withTransaction(async (tx) => {
    const existingListRes = await tx.query<{ id: string }>(
      'SELECT id FROM grocery_lists WHERE user_id = $1 AND plan_id = $2 LIMIT 1',
      [userId, planId]
    );

    let targetListId: string;
    if (existingListRes.rows.length > 0) {
      targetListId = existingListRes.rows[0].id;
      await tx.query(
        `UPDATE grocery_lists SET title = $1, week_start_date = $2, updated_at = NOW()
         WHERE id = $3`,
        [`Grocery List – ${plan.title}`, plan.week_start_date, targetListId]
      );
      // Remember purchased state of auto-generated items so user doesn't lose checkoffs unnecessarily
      const prevAutoRes = await tx.query<{
        item_name: string;
        category: string;
        is_purchased: boolean;
      }>(
        `SELECT item_name, category, is_purchased FROM grocery_items
         WHERE grocery_list_id = $1 AND is_manual = FALSE`,
        [targetListId]
      );
      const purchasedKeys = new Set(
        prevAutoRes.rows
          .filter((r) => r.is_purchased)
          .map((r) => `${r.item_name.toLowerCase()}::${r.category}`)
      );

      // Delete ONLY auto-generated items, preserving manual items (is_manual = TRUE)!
      await tx.query(
        'DELETE FROM grocery_items WHERE grocery_list_id = $1 AND is_manual = FALSE',
        [targetListId]
      );

      for (const [key, entry] of aggregated.entries()) {
        await tx.query(
          `INSERT INTO grocery_items (
            grocery_list_id, user_id, item_name, category,
            quantity_value, unit, is_purchased, is_manual
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,FALSE)`,
          [
            targetListId,
            userId,
            entry.item_name,
            entry.category,
            entry.quantity_value,
            entry.unit,
            purchasedKeys.has(key),
          ]
        );
      }
    } else {
      const createdRes = await tx.query<{ id: string }>(
        `INSERT INTO grocery_lists (user_id, plan_id, title, week_start_date)
         VALUES ($1, $2, $3, $4)
         RETURNING id`,
        [userId, planId, `Grocery List – ${plan.title}`, plan.week_start_date]
      );
      targetListId = createdRes.rows[0].id;

      for (const entry of aggregated.values()) {
        await tx.query(
          `INSERT INTO grocery_items (
            grocery_list_id, user_id, item_name, category,
            quantity_value, unit, is_purchased, is_manual
          ) VALUES ($1,$2,$3,$4,$5,$6,FALSE,FALSE)`,
          [
            targetListId,
            userId,
            entry.item_name,
            entry.category,
            entry.quantity_value,
            entry.unit,
          ]
        );
      }
    }

    return targetListId;
  });

  return getGroceryListById(userId, listId);
}

export async function addManualGroceryItem(
  userId: string,
  listId: string,
  input: {
    item_name: string;
    category: GroceryCategory;
    quantity_value: number;
    unit: string;
    notes?: string | null;
  }
): Promise<GroceryList> {
  const own = await query(
    'SELECT id FROM grocery_lists WHERE id = $1 AND user_id = $2',
    [listId, userId]
  );
  if (own.rows.length === 0) {
    throw new AppError(404, 'Grocery list not found', 'NOT_FOUND');
  }

  await query(
    `INSERT INTO grocery_items (
      grocery_list_id, user_id, item_name, category,
      quantity_value, unit, is_purchased, is_manual, notes
    ) VALUES ($1,$2,$3,$4,$5,$6,FALSE,TRUE,$7)`,
    [
      listId,
      userId,
      input.item_name.trim(),
      input.category,
      input.quantity_value,
      input.unit.trim() || 'g',
      input.notes?.trim() || null,
    ]
  );
  await query('UPDATE grocery_lists SET updated_at = NOW() WHERE id = $1', [
    listId,
  ]);
  return getGroceryListById(userId, listId);
}

export async function updateGroceryItem(
  userId: string,
  listId: string,
  itemId: string,
  input: Partial<{
    item_name: string;
    category: GroceryCategory;
    quantity_value: number;
    unit: string;
    is_purchased: boolean;
    notes: string | null;
  }>
): Promise<GroceryList> {
  const existing = await query(
    'SELECT * FROM grocery_items WHERE id = $1 AND grocery_list_id = $2 AND user_id = $3',
    [itemId, listId, userId]
  );
  if (existing.rows.length === 0) {
    throw new AppError(404, 'Grocery item not found', 'NOT_FOUND');
  }
  const cur = existing.rows[0];
  await query(
    `UPDATE grocery_items SET
      item_name = $1,
      category = $2,
      quantity_value = $3,
      unit = $4,
      is_purchased = $5,
      notes = $6,
      updated_at = NOW()
     WHERE id = $7 AND user_id = $8`,
    [
      input.item_name?.trim() ?? cur.item_name,
      input.category ?? cur.category,
      input.quantity_value ?? cur.quantity_value,
      input.unit?.trim() ?? cur.unit,
      input.is_purchased !== undefined ? input.is_purchased : cur.is_purchased,
      input.notes !== undefined ? input.notes : cur.notes,
      itemId,
      userId,
    ]
  );
  await query('UPDATE grocery_lists SET updated_at = NOW() WHERE id = $1', [
    listId,
  ]);
  return getGroceryListById(userId, listId);
}

export async function deleteGroceryItem(
  userId: string,
  listId: string,
  itemId: string
): Promise<GroceryList> {
  const res = await query(
    'DELETE FROM grocery_items WHERE id = $1 AND grocery_list_id = $2 AND user_id = $3 RETURNING id',
    [itemId, listId, userId]
  );
  if (res.rows.length === 0) {
    throw new AppError(404, 'Grocery item not found', 'NOT_FOUND');
  }
  await query('UPDATE grocery_lists SET updated_at = NOW() WHERE id = $1', [
    listId,
  ]);
  return getGroceryListById(userId, listId);
}

export async function deleteGroceryList(
  userId: string,
  listId: string
): Promise<void> {
  const res = await query(
    'DELETE FROM grocery_lists WHERE id = $1 AND user_id = $2 RETURNING id',
    [listId, userId]
  );
  if (res.rows.length === 0) {
    throw new AppError(404, 'Grocery list not found', 'NOT_FOUND');
  }
}
