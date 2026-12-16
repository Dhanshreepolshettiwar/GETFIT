import { Router } from 'express';
import {
  applyMealTemplateHandler,
  copyDayFoodLogsHandler,
  createCustomFoodHandler,
  createFoodLogHandler,
  createMealTemplateHandler,
  deleteCustomFoodHandler,
  deleteFoodLogHandler,
  deleteMealTemplateHandler,
  getFoodLogsHandler,
  listFoodsHandler,
  listMealTemplatesHandler,
  logPlannedMealHandler,
  toggleFavoriteHandler,
  updateCustomFoodHandler,
  updateFoodLogHandler,
} from '../controllers/foodController';
import { requireAuth } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

router.get('/', listFoodsHandler);
router.post('/custom', createCustomFoodHandler);
router.put('/custom/:id', updateCustomFoodHandler);
router.delete('/custom/:id', deleteCustomFoodHandler);
router.post('/favorites/toggle', toggleFavoriteHandler);

router.get('/logs', getFoodLogsHandler);
router.post('/logs', createFoodLogHandler);
router.put('/logs/:id', updateFoodLogHandler);
router.delete('/logs/:id', deleteFoodLogHandler);
router.post('/logs/copy-day', copyDayFoodLogsHandler);
router.post('/logs/log-planned-meal', logPlannedMealHandler);

router.get('/templates', listMealTemplatesHandler);
router.post('/templates', createMealTemplateHandler);
router.post('/templates/:id/apply', applyMealTemplateHandler);
router.delete('/templates/:id', deleteMealTemplateHandler);

export default router;
