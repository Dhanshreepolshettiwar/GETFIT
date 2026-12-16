import { Request, Response } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../middleware/errorHandler';
import { todayISO } from '../utils/date';
import {
  applyWorkoutTemplateToDay,
  createCustomExercise,
  createWorkoutLog,
  createWorkoutPlan,
  deleteWorkoutLog,
  deleteWorkoutPlan,
  getExerciseProgress,
  listExercises,
  listWorkoutLogs,
  listWorkoutPlans,
  updateWorkoutLog,
  updateWorkoutPlan,
} from '../services/workoutService';

const categoryEnum = z.enum([
  'Strength training',
  'Walking',
  'Cardio',
  'Core workouts',
  'Mobility',
  'Rest days',
]);

const exerciseInputSchema = z.object({
  exercise_id: z.string().uuid().nullable().optional(),
  exercise_name: z.string().trim().min(1).max(160),
  muscle_group: z.string().trim().min(1).max(120),
  sets: z.number().int().min(1).max(50).nullable().optional(),
  reps: z.number().int().min(1).max(500).nullable().optional(),
  weight_kg: z.number().min(0).max(500).nullable().optional(),
  duration_min: z.number().int().min(1).max(600).nullable().optional(),
  notes: z.string().max(400).nullable().optional(),
});

export const listExercisesHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const exercises = await listExercises(
      req.user!.id,
      req.query.category ? String(req.query.category) : undefined
    );
    res.json({ exercises });
  }
);

export const createCustomExerciseHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = z
      .object({
        name: z.string().trim().min(1).max(160),
        category: categoryEnum,
        muscle_group: z.string().trim().min(1).max(120),
        default_sets: z.number().int().min(1).max(50).nullable().optional(),
        default_reps: z.number().int().min(1).max(500).nullable().optional(),
        default_duration_min: z.number().int().min(1).max(600).nullable().optional(),
        instructions: z.string().max(600).nullable().optional(),
      })
      .parse(req.body);
    const exercise = await createCustomExercise(req.user!.id, body);
    res.status(201).json({ exercise });
  }
);

export const listWorkoutPlansHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const plans = await listWorkoutPlans(req.user!.id);
    res.json({ plans });
  }
);

export const createWorkoutPlanHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = z
      .object({
        title: z.string().trim().min(1).max(140),
        day_of_week: z.number().int().min(1).max(7).nullable().optional(),
        category: categoryEnum,
        notes: z.string().max(600).nullable().optional(),
        is_template: z.boolean().optional(),
        exercises: z.array(exerciseInputSchema).default([]),
      })
      .parse(req.body);
    const plan = await createWorkoutPlan(req.user!.id, body);
    res.status(201).json({ plan });
  }
);

export const updateWorkoutPlanHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = z
      .object({
        title: z.string().trim().min(1).max(140).optional(),
        day_of_week: z.number().int().min(1).max(7).nullable().optional(),
        category: categoryEnum.optional(),
        notes: z.string().max(600).nullable().optional(),
        is_template: z.boolean().optional(),
        exercises: z.array(exerciseInputSchema).optional(),
      })
      .parse(req.body);
    const plan = await updateWorkoutPlan(
      req.user!.id,
      String(req.params.id),
      body
    );
    res.json({ plan });
  }
);

export const deleteWorkoutPlanHandler = asyncHandler(
  async (req: Request, res: Response) => {
    await deleteWorkoutPlan(req.user!.id, String(req.params.id));
    res.json({ ok: true });
  }
);

export const applyWorkoutTemplateHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = z
      .object({ day_of_week: z.number().int().min(1).max(7) })
      .parse(req.body);
    const plan = await applyWorkoutTemplateToDay(
      req.user!.id,
      String(req.params.id),
      body.day_of_week
    );
    res.status(201).json({ plan });
  }
);

export const listWorkoutLogsHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const logs = await listWorkoutLogs(req.user!.id);
    res.json({ logs });
  }
);

export const createWorkoutLogHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = z
      .object({
        log_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).default(todayISO()),
        workout_plan_id: z.string().uuid().nullable().optional(),
        title: z.string().trim().min(1).max(140),
        category: categoryEnum,
        completed: z.boolean().optional(),
        duration_min: z.number().int().min(1).max(600).nullable().optional(),
        notes: z.string().max(600).nullable().optional(),
        exercises: z.array(exerciseInputSchema).optional(),
      })
      .parse(req.body);
    const log = await createWorkoutLog(req.user!.id, body);
    res.status(201).json({ log });
  }
);

export const updateWorkoutLogHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = z
      .object({
        completed: z.boolean().optional(),
        duration_min: z.number().int().min(1).max(600).nullable().optional(),
        notes: z.string().max(600).nullable().optional(),
        title: z.string().trim().min(1).max(140).optional(),
        exercises: z.array(exerciseInputSchema).optional(),
      })
      .parse(req.body);
    const log = await updateWorkoutLog(
      req.user!.id,
      String(req.params.id),
      body
    );
    res.json({ log });
  }
);

export const deleteWorkoutLogHandler = asyncHandler(
  async (req: Request, res: Response) => {
    await deleteWorkoutLog(req.user!.id, String(req.params.id));
    res.json({ ok: true });
  }
);

export const getExerciseProgressHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const data = await getExerciseProgress(
      req.user!.id,
      req.query.exerciseName ? String(req.query.exerciseName) : undefined
    );
    res.json(data);
  }
);
