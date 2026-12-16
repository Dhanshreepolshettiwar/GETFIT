import { Request, Response } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../middleware/errorHandler';
import { todayISO } from '../utils/date';
import {
  createBodyMeasurement,
  createStepLog,
  createWaterLog,
  createWeightLog,
  deleteBodyMeasurement,
  deleteStepLog,
  deleteWaterLog,
  deleteWeightLog,
  getStepsOverview,
  getWaterOverview,
  getWeightAndMeasurementsOverview,
  updateBodyMeasurement,
  updateStepLog,
  updateWaterLog,
  updateWeightLog,
} from '../services/trackingService';

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const getWaterHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const date = req.query.date ? String(req.query.date) : todayISO();
    const data = await getWaterOverview(req.user!.id, date);
    res.json(data);
  }
);

export const createWaterHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = z
      .object({
        log_date: z.string().regex(dateRegex).default(todayISO()),
        amount_ml: z.number().int().min(1).max(5000),
        notes: z.string().max(240).nullable().optional(),
      })
      .parse(req.body);
    const entry = await createWaterLog(req.user!.id, body);
    res.status(201).json({ entry });
  }
);

export const updateWaterHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = z
      .object({
        log_date: z.string().regex(dateRegex).optional(),
        amount_ml: z.number().int().min(1).max(5000).optional(),
        notes: z.string().max(240).nullable().optional(),
      })
      .parse(req.body);
    const entry = await updateWaterLog(
      req.user!.id,
      String(req.params.id),
      body
    );
    res.json({ entry });
  }
);

export const deleteWaterHandler = asyncHandler(
  async (req: Request, res: Response) => {
    await deleteWaterLog(req.user!.id, String(req.params.id));
    res.json({ ok: true });
  }
);

export const getWeightOverviewHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const data = await getWeightAndMeasurementsOverview(req.user!.id);
    res.json(data);
  }
);

export const createWeightHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = z
      .object({
        log_date: z.string().regex(dateRegex).default(todayISO()),
        weight_kg: z.number().min(20).max(350),
        notes: z.string().max(300).nullable().optional(),
      })
      .parse(req.body);
    const entry = await createWeightLog(req.user!.id, body);
    res.status(201).json({ entry });
  }
);

export const updateWeightHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = z
      .object({
        log_date: z.string().regex(dateRegex).optional(),
        weight_kg: z.number().min(20).max(350).optional(),
        notes: z.string().max(300).nullable().optional(),
      })
      .parse(req.body);
    const entry = await updateWeightLog(
      req.user!.id,
      String(req.params.id),
      body
    );
    res.json({ entry });
  }
);

export const deleteWeightHandler = asyncHandler(
  async (req: Request, res: Response) => {
    await deleteWeightLog(req.user!.id, String(req.params.id));
    res.json({ ok: true });
  }
);

export const createMeasurementHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = z
      .object({
        log_date: z.string().regex(dateRegex).default(todayISO()),
        waist_cm: z.number().min(30).max(250).nullable().optional(),
        hip_cm: z.number().min(30).max(250).nullable().optional(),
        thigh_cm: z.number().min(20).max(150).nullable().optional(),
        arm_cm: z.number().min(10).max(100).nullable().optional(),
        notes: z.string().max(300).nullable().optional(),
      })
      .parse(req.body);
    const entry = await createBodyMeasurement(req.user!.id, body);
    res.status(201).json({ entry });
  }
);

export const updateMeasurementHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = z
      .object({
        log_date: z.string().regex(dateRegex).optional(),
        waist_cm: z.number().min(30).max(250).nullable().optional(),
        hip_cm: z.number().min(30).max(250).nullable().optional(),
        thigh_cm: z.number().min(20).max(150).nullable().optional(),
        arm_cm: z.number().min(10).max(100).nullable().optional(),
        notes: z.string().max(300).nullable().optional(),
      })
      .parse(req.body);
    const entry = await updateBodyMeasurement(
      req.user!.id,
      String(req.params.id),
      body
    );
    res.json({ entry });
  }
);

export const deleteMeasurementHandler = asyncHandler(
  async (req: Request, res: Response) => {
    await deleteBodyMeasurement(req.user!.id, String(req.params.id));
    res.json({ ok: true });
  }
);

export const getStepsHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const date = req.query.date ? String(req.query.date) : todayISO();
    const data = await getStepsOverview(req.user!.id, date);
    res.json(data);
  }
);

export const createStepHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = z
      .object({
        log_date: z.string().regex(dateRegex).default(todayISO()),
        steps: z.number().int().min(0).max(200000),
        walking_duration_min: z.number().int().min(0).max(1440).nullable().optional(),
        distance_km: z.number().min(0).max(300).nullable().optional(),
        notes: z.string().max(300).nullable().optional(),
      })
      .parse(req.body);
    const entry = await createStepLog(req.user!.id, body);
    res.status(201).json({ entry });
  }
);

export const updateStepHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = z
      .object({
        log_date: z.string().regex(dateRegex).optional(),
        steps: z.number().int().min(0).max(200000).optional(),
        walking_duration_min: z.number().int().min(0).max(1440).nullable().optional(),
        distance_km: z.number().min(0).max(300).nullable().optional(),
        notes: z.string().max(300).nullable().optional(),
      })
      .parse(req.body);
    const entry = await updateStepLog(
      req.user!.id,
      String(req.params.id),
      body
    );
    res.json({ entry });
  }
);

export const deleteStepHandler = asyncHandler(
  async (req: Request, res: Response) => {
    await deleteStepLog(req.user!.id, String(req.params.id));
    res.json({ ok: true });
  }
);
