import { Request, Response } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../middleware/errorHandler';
import { todayISO } from '../utils/date';
import {
  applyMealTemplate,
  copyFoodLogsFromDate,
  createCustomFood,
  createFoodLog,
  createMealTemplate,
  deleteCustomFood,
  deleteFoodLog,
  deleteMealTemplate,
  getFoodLogsForDate,
  listFoods,
  listMealTemplates,
  logPlannedMealAsActual,
  toggleFavoriteFood,
  updateCustomFood,
  updateFoodLog,
} from '../services/foodService';
import { GROCERY_CATEGORIES, GroceryCategory } from '../../../shared/types';

const groceryCatEnum = z.enum(
  GROCERY_CATEGORIES as [GroceryCategory, ...GroceryCategory[]]
);
const mealTypeEnum = z.enum(['breakfast', 'lunch', 'snack', 'dinner']);
const measurementEnum = z.enum(['raw', 'cooked']);
const sourceEnum = z.enum([
  'standard_reference',
  'estimated',
  'package_label',
  'user_custom',
]);
const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const listFoodsHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const foods = await listFoods(req.user!.id, {
      search: req.query.search ? String(req.query.search) : undefined,
      category: req.query.category ? String(req.query.category) : undefined,
      favoritesOnly: req.query.favoritesOnly === 'true',
      customOnly: req.query.customOnly === 'true',
      measurementType:
        req.query.measurementType === 'raw' ||
        req.query.measurementType === 'cooked'
          ? req.query.measurementType
          : undefined,
    });
    res.json({ foods });
  }
);

const customFoodSchema = z.object({
  base_food_id: z.string().uuid().nullable().optional(),
  name: z.string().trim().min(1).max(160),
  brand_or_label: z.string().trim().max(120).nullable().optional(),
  category: z.string().trim().max(80).optional(),
  grocery_category: groceryCatEnum.default('Other'),
  measurement_type: measurementEnum,
  reference_grams: z.number().positive().max(2000).default(100),
  calories: z.number().min(0).max(5000),
  protein_g: z.number().min(0).max(500),
  carbs_g: z.number().min(0).max(500),
  fat_g: z.number().min(0).max(500),
  fibre_g: z.number().min(0).max(300).default(0),
  sugar_g: z.number().min(0).max(500).nullable().optional(),
  is_estimated: z.boolean().optional(),
  source_type: sourceEnum.optional(),
  notes: z.string().max(400).nullable().optional(),
});

export const createCustomFoodHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = customFoodSchema.parse(req.body);
    const food = await createCustomFood(req.user!.id, body);
    res.status(201).json({ food });
  }
);

export const updateCustomFoodHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = customFoodSchema.partial().parse(req.body);
    const food = await updateCustomFood(
      req.user!.id,
      String(req.params.id),
      body
    );
    res.json({ food });
  }
);

export const deleteCustomFoodHandler = asyncHandler(
  async (req: Request, res: Response) => {
    await deleteCustomFood(req.user!.id, String(req.params.id));
    res.json({ ok: true });
  }
);

export const toggleFavoriteHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = z
      .object({
        food_id: z.string().uuid().nullable().optional(),
        custom_food_id: z.string().uuid().nullable().optional(),
      })
      .parse(req.body);
    const result = await toggleFavoriteFood(req.user!.id, body);
    res.json(result);
  }
);

export const getFoodLogsHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const date = req.query.date ? String(req.query.date) : todayISO();
    const data = await getFoodLogsForDate(req.user!.id, date);
    res.json(data);
  }
);

export const createFoodLogHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const schema = z.object({
      log_date: z.string().regex(dateRegex).default(todayISO()),
      meal_type: mealTypeEnum,
      food_id: z.string().uuid().nullable().optional(),
      custom_food_id: z.string().uuid().nullable().optional(),
      food_name: z.string().trim().min(1).max(180).optional(),
      quantity_g: z.number().positive().max(5000),
      measurement_type: measurementEnum.optional(),
      calories: z.number().min(0).max(5000).optional(),
      protein_g: z.number().min(0).max(500).optional(),
      carbs_g: z.number().min(0).max(500).optional(),
      fat_g: z.number().min(0).max(500).optional(),
      fibre_g: z.number().min(0).max(300).optional(),
      sugar_g: z.number().min(0).max(500).nullable().optional(),
      is_estimated: z.boolean().optional(),
      source_type: sourceEnum.optional(),
      notes: z.string().max(400).nullable().optional(),
    });
    const body = schema.parse(req.body);
    const entry = await createFoodLog(req.user!.id, body);
    res.status(201).json({ entry });
  }
);

export const updateFoodLogHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const schema = z.object({
      meal_type: mealTypeEnum.optional(),
      food_name: z.string().trim().min(1).max(180).optional(),
      quantity_g: z.number().positive().max(5000).optional(),
      measurement_type: measurementEnum.optional(),
      calories: z.number().min(0).max(5000).optional(),
      protein_g: z.number().min(0).max(500).optional(),
      carbs_g: z.number().min(0).max(500).optional(),
      fat_g: z.number().min(0).max(500).optional(),
      fibre_g: z.number().min(0).max(300).optional(),
      sugar_g: z.number().min(0).max(500).nullable().optional(),
      notes: z.string().max(400).nullable().optional(),
    });
    const body = schema.parse(req.body);
    const entry = await updateFoodLog(req.user!.id, String(req.params.id), body);
    res.json({ entry });
  }
);

export const deleteFoodLogHandler = asyncHandler(
  async (req: Request, res: Response) => {
    await deleteFoodLog(req.user!.id, String(req.params.id));
    res.json({ ok: true });
  }
);

export const copyDayFoodLogsHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = z
      .object({
        source_date: z.string().regex(dateRegex),
        target_date: z.string().regex(dateRegex),
        meal_type: mealTypeEnum.optional(),
      })
      .parse(req.body);
    const entries = await copyFoodLogsFromDate(req.user!.id, body);
    res.status(201).json({ entries });
  }
);

export const logPlannedMealHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = z
      .object({
        planned_meal_id: z.string().uuid(),
        target_date: z.string().regex(dateRegex).default(todayISO()),
      })
      .parse(req.body);
    const entries = await logPlannedMealAsActual(
      req.user!.id,
      body.planned_meal_id,
      body.target_date
    );
    res.status(201).json({ entries });
  }
);

export const listMealTemplatesHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const templates = await listMealTemplates(req.user!.id);
    res.json({ templates });
  }
);

export const createMealTemplateHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = z
      .object({
        name: z.string().trim().min(1).max(160),
        meal_type: mealTypeEnum,
        cooking_instructions: z.string().max(1000).nullable().optional(),
        notes: z.string().max(400).nullable().optional(),
        items: z
          .array(
            z.object({
              food_id: z.string().uuid().nullable().optional(),
              custom_food_id: z.string().uuid().nullable().optional(),
              food_name: z.string().trim().min(1).max(180),
              grocery_category: groceryCatEnum.optional(),
              quantity_g: z.number().positive().max(5000),
              measurement_type: measurementEnum,
              calories: z.number().min(0),
              protein_g: z.number().min(0),
              carbs_g: z.number().min(0),
              fat_g: z.number().min(0),
              fibre_g: z.number().min(0),
              sugar_g: z.number().min(0).nullable().optional(),
            })
          )
          .min(1),
      })
      .parse(req.body);
    const template = await createMealTemplate(req.user!.id, body);
    res.status(201).json({ template });
  }
);

export const applyMealTemplateHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = z
      .object({
        log_date: z.string().regex(dateRegex).default(todayISO()),
        meal_type: mealTypeEnum.optional(),
      })
      .parse(req.body);
    const entries = await applyMealTemplate(
      req.user!.id,
      String(req.params.id),
      body
    );
    res.status(201).json({ entries });
  }
);

export const deleteMealTemplateHandler = asyncHandler(
  async (req: Request, res: Response) => {
    await deleteMealTemplate(req.user!.id, String(req.params.id));
    res.json({ ok: true });
  }
);
