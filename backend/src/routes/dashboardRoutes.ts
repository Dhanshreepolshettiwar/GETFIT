import { Router } from 'express';
import {
  getAnalyticsHandler,
  getDashboardHandler,
} from '../controllers/dashboardController';
import { requireAuth } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

router.get('/dashboard', getDashboardHandler);
router.get('/analytics', getAnalyticsHandler);

export default router;
