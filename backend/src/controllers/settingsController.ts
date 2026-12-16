import { Request, Response } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../middleware/errorHandler';
import {
  createMemberAccount,
  getSettingsOverview,
  setPublicRegistration,
  updateMemberStatus,
  updateProfile,
  updateTargets,
} from '../services/settingsService';

const profileSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  age: z.number().int().min(13).max(120).nullable().optional(),
  height_cm: z.number().min(80).max(250).nullable().optional(),
  current_weight_kg: z.number().min(20).max(350).nullable().optional(),
  goal_weight_kg: z.number().min(20).max(350).nullable().optional(),
  activity_level: z
    .enum(['sedentary', 'light', 'moderate', 'active', 'very_active'])
    .optional(),
  dietary_preference: z
    .enum(['vegetarian', 'eggetarian', 'vegan', 'jain_vegetarian', 'custom'])
    .optional(),
  food_exclusions: z.array(z.string().max(60)).max(50).optional(),
});

const targetsSchema = z.object({
  calorie_target: z.number().int().min(800).max(8000).optional(),
  protein_target_g: z.number().int().min(20).max(400).optional(),
  carbs_target_g: z.number().int().min(20).max(800).optional(),
  fat_target_g: z.number().int().min(10).max(300).optional(),
  fibre_target_g: z.number().int().min(5).max(150).optional(),
  water_target_ml: z.number().int().min(500).max(10000).optional(),
  step_target: z.number().int().min(500).max(100000).optional(),
  weight_unit: z.enum(['kg', 'lb']).optional(),
  measurement_unit: z.enum(['cm', 'in']).optional(),
  volume_unit: z.enum(['ml', 'oz']).optional(),
});

export const getSettingsHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const data = await getSettingsOverview(req.user!.id, req.user!.role);
    res.json(data);
  }
);

export const updateProfileHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = profileSchema.parse(req.body);
    const data = await updateProfile(req.user!.id, body);
    res.json(data);
  }
);

export const updateTargetsHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = targetsSchema.parse(req.body);
    const settings = await updateTargets(req.user!.id, body);
    res.json({ settings });
  }
);

export const updateAccessHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = z
      .object({ allow_public_registration: z.boolean() })
      .parse(req.body);
    const data = await setPublicRegistration(body.allow_public_registration);
    res.json(data);
  }
);

export const createMemberHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = z
      .object({
        name: z.string().trim().min(1).max(120),
        email: z.string().email(),
        password: z.string().min(8),
        role: z.enum(['owner', 'member']).optional(),
      })
      .parse(req.body);
    const user = await createMemberAccount(body);
    res.status(201).json({ user });
  }
);

export const updateMemberStatusHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = z.object({ is_active: z.boolean() }).parse(req.body);
    const user = await updateMemberStatus(
      req.user!.id,
      String(req.params.id),
      body.is_active
    );
    res.json({ user });
  }
);
