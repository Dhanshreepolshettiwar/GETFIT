import { Request, Response } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../middleware/errorHandler';
import {
  addPlannedFoodItem,
  addPlannedMeal,
  copyMealsBetweenDays,
  createWeeklyPlan,
  deletePlannedFoodItem,
  deletePlannedMeal,
  deleteWeeklyPlan,
  getActiveWeeklyPlan,
  getMealReplacements,
  getWeeklyPlanById,
  listWeeklyPlans,
  replacePlannedMeal,
  updatePlannedFoodItem,
  updatePlannedMeal,
  updateWeeklyPlan,
} from '../services/mealPlanService';
import { GROCERY_CATEGORIES, GroceryCategory } from '../../../shared/types';

const groceryCatEnum = z.enum(
  GROCERY_CATEGORIES as [GroceryCategory, ...GroceryCategory[]]
);
const mealTypeEnum = z.enum(['breakfast', 'lunch', 'snack', 'dinner']);
const measurementEnum = z.enum(['raw', 'cooked']);
const modeEnum = z.enum(['same_every_day', 'custom_days']);
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

const planItemSchema = z.object({
  food_id: z.string().uuid().nullable().optional(),
  custom_food_id: z.string().uuid().nullable().optional(),
  food_name: z.string().trim().min(1).max(180).optional(),
  grocery_category: groceryCatEnum.optional(),
  quantity_g: z.number().positive().max(5000),
  measurement_type: measurementEnum.optional(),
  calories: z.number().min(0).optional(),
  protein_g: z.number().min(0).optional(),
  carbs_g: z.number().min(0).optional(),
  fat_g: z.number().min(0).optional(),
  fibre_g: z.number().min(0).optional(),
  sugar_g: z.number().min(0).nullable().optional(),
  is_estimated: z.boolean().optional(),
});

export const listPlansHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const plans = await listWeeklyPlans(req.user!.id);
    res.json({ plans });
  }
);

export const getActivePlanHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const plan = await getActiveWeeklyPlan(req.user!.id);
    res.json({ plan });
  }
);

export const getPlanByIdHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const plan = await getWeeklyPlanById(req.user!.id, String(req.params.id));
    res.json({ plan });
  }
);

export const createPlanHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = z
      .object({
        title: z.string().trim().min(1).max(140),
        week_start_date: z.string().regex(dateRegex),
        mode: modeEnum.optional(),
        notes: z.string().max(1000).nullable().optional(),
        copy_from_plan_id: z.string().uuid().nullable().optional(),
        set_active: z.boolean().optional(),
      })
      .parse(req.body);
    const plan = await createWeeklyPlan(req.user!.id, body);
    res.status(201).json({ plan });
  }
);

export const updatePlanHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = z
      .object({
        title: z.string().trim().min(1).max(140).optional(),
        week_start_date: z.string().regex(dateRegex).optional(),
        mode: modeEnum.optional(),
        notes: z.string().max(1000).nullable().optional(),
        is_active: z.boolean().optional(),
        source_day_for_all: z.number().int().min(1).max(7).optional(),
      })
      .parse(req.body);
    const plan = await updateWeeklyPlan(
      req.user!.id,
      String(req.params.id),
      body
    );
    res.json({ plan });
  }
);

export const deletePlanHandler = asyncHandler(
  async (req: Request, res: Response) => {
    await deleteWeeklyPlan(req.user!.id, String(req.params.id));
    res.json({ ok: true });
  }
);

export const addMealHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = z
      .object({
        day_of_week: z.number().int().min(0).max(7),
        meal_type: mealTypeEnum,
        meal_name: z.string().trim().min(1).max(180),
        cooking_instructions: z.string().max(1500).nullable().optional(),
        notes: z.string().max(500).nullable().optional(),
        items: z.array(planItemSchema).optional(),
      })
      .parse(req.body);
    const plan = await addPlannedMeal(
      req.user!.id,
      String(req.params.id),
      body
    );
    res.status(201).json({ plan });
  }
);

export const updateMealHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = z
      .object({
        meal_type: mealTypeEnum.optional(),
        meal_name: z.string().trim().min(1).max(180).optional(),
        cooking_instructions: z.string().max(1500).nullable().optional(),
        notes: z.string().max(500).nullable().optional(),
      })
      .parse(req.body);
    const plan = await updatePlannedMeal(
      req.user!.id,
      String(req.params.id),
      String(req.params.mealId),
      body
    );
    res.json({ plan });
  }
);

export const deleteMealHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const plan = await deletePlannedMeal(
      req.user!.id,
      String(req.params.id),
      String(req.params.mealId)
    );
    res.json({ plan });
  }
);

export const addMealItemHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = planItemSchema.parse(req.body);
    const plan = await addPlannedFoodItem(
      req.user!.id,
      String(req.params.id),
      String(req.params.mealId),
      body
    );
    res.status(201).json({ plan });
  }
);

export const updateMealItemHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = planItemSchema.partial().parse(req.body);
    const plan = await updatePlannedFoodItem(
      req.user!.id,
      String(req.params.id),
      String(req.params.mealId),
      String(req.params.itemId),
      body
    );
    res.json({ plan });
  }
);

export const deleteMealItemHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const plan = await deletePlannedFoodItem(
      req.user!.id,
      String(req.params.id),
      String(req.params.mealId),
      String(req.params.itemId)
    );
    res.json({ plan });
  }
);

export const copyDayHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = z
      .object({
        source_day: z.number().int().min(0).max(7),
        target_days: z.array(z.number().int().min(1).max(7)).min(1),
        meal_id: z.string().uuid().optional(),
        replace_existing: z.boolean().optional(),
      })
      .parse(req.body);
    const plan = await copyMealsBetweenDays(
      req.user!.id,
      String(req.params.id),
      body
    );
    res.json({ plan });
  }
);

export const getMealReplacementsHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const options = await getMealReplacements(
      req.user!.id,
      String(req.params.id),
      String(req.params.mealId)
    );
    res.json({ options });
  }
);

export const replaceMealHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = z
      .object({
        meal_name: z.string().trim().min(1).max(180),
        cooking_instructions: z.string().max(1500).nullable().optional(),
        notes: z.string().max(500).nullable().optional(),
        items: z.array(planItemSchema).min(1),
      })
      .parse(req.body);
    const plan = await replacePlannedMeal(
      req.user!.id,
      String(req.params.id),
      String(req.params.mealId),
      body
    );
    res.json({ plan });
  }
);
