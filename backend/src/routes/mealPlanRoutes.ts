import { Router } from 'express';
import {
  addMealHandler,
  addMealItemHandler,
  copyDayHandler,
  createPlanHandler,
  deleteMealHandler,
  deleteMealItemHandler,
  deletePlanHandler,
  getActivePlanHandler,
  getMealReplacementsHandler,
  getPlanByIdHandler,
  listPlansHandler,
  replaceMealHandler,
  updateMealHandler,
  updateMealItemHandler,
  updatePlanHandler,
} from '../controllers/mealPlanController';
import { requireAuth } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

router.get('/', listPlansHandler);
router.get('/active', getActivePlanHandler);
router.post('/', createPlanHandler);
router.get('/:id', getPlanByIdHandler);
router.put('/:id', updatePlanHandler);
router.delete('/:id', deletePlanHandler);

router.post('/:id/copy-day', copyDayHandler);
router.post('/:id/meals', addMealHandler);
router.put('/:id/meals/:mealId', updateMealHandler);
router.delete('/:id/meals/:mealId', deleteMealHandler);
router.get('/:id/meals/:mealId/replacements', getMealReplacementsHandler);
router.post('/:id/meals/:mealId/replace', replaceMealHandler);

router.post('/:id/meals/:mealId/items', addMealItemHandler);
router.put('/:id/meals/:mealId/items/:itemId', updateMealItemHandler);
router.delete('/:id/meals/:mealId/items/:itemId', deleteMealItemHandler);

export default router;
