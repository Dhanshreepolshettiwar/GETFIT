import { Request, Response } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../middleware/errorHandler';
import { todayISO } from '../utils/date';
import {
  createHabit,
  deleteHabit,
  listHabitsWithStatus,
  seedStarterHabits,
  toggleHabitCompletion,
  updateHabit,
} from '../services/habitService';

export const listHabitsHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const date = req.query.date ? String(req.query.date) : todayISO();
    const data = await listHabitsWithStatus(req.user!.id, date);
    res.json(data);
  }
);

export const createHabitHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = z
      .object({
        title: z.string().trim().min(1).max(120),
        category: z.string().trim().max(60).optional(),
        description: z.string().max(300).nullable().optional(),
      })
      .parse(req.body);
    const habit = await createHabit(req.user!.id, body);
    res.status(201).json({ habit });
  }
);

export const seedStarterHabitsHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const created = await seedStarterHabits(req.user!.id);
    res.status(201).json({ created });
  }
);

export const updateHabitHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = z
      .object({
        title: z.string().trim().min(1).max(120).optional(),
        category: z.string().trim().max(60).optional(),
        description: z.string().max(300).nullable().optional(),
        is_active: z.boolean().optional(),
      })
      .parse(req.body);
    const habit = await updateHabit(req.user!.id, String(req.params.id), body);
    res.json({ habit });
  }
);

export const deleteHabitHandler = asyncHandler(
  async (req: Request, res: Response) => {
    await deleteHabit(req.user!.id, String(req.params.id));
    res.json({ ok: true });
  }
);

export const toggleHabitHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = z
      .object({
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).default(todayISO()),
      })
      .parse(req.body || {});
    const result = await toggleHabitCompletion(
      req.user!.id,
      String(req.params.id),
      body.date
    );
    res.json(result);
  }
);
