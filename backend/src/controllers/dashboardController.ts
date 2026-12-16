import { Request, Response } from 'express';
import { asyncHandler } from '../middleware/errorHandler';
import { todayISO } from '../utils/date';
import { getDashboardData } from '../services/dashboardService';
import { getAnalyticsData } from '../services/analyticsService';

export const getDashboardHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const date = req.query.date ? String(req.query.date) : todayISO();
    const data = await getDashboardData(req.user!.id, date);
    res.json(data);
  }
);

export const getAnalyticsHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const range = req.query.range === 'monthly' ? 'monthly' : 'weekly';
    const data = await getAnalyticsData(req.user!.id, range);
    res.json(data);
  }
);
