import { Router } from 'express';
import {
  applyWorkoutTemplateHandler,
  createCustomExerciseHandler,
  createWorkoutLogHandler,
  createWorkoutPlanHandler,
  deleteWorkoutLogHandler,
  deleteWorkoutPlanHandler,
  getExerciseProgressHandler,
  listExercisesHandler,
  listWorkoutLogsHandler,
  listWorkoutPlansHandler,
  updateWorkoutLogHandler,
  updateWorkoutPlanHandler,
} from '../controllers/workoutController';
import { requireAuth } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

router.get('/exercises', listExercisesHandler);
router.post('/exercises', createCustomExerciseHandler);

router.get('/plans', listWorkoutPlansHandler);
router.post('/plans', createWorkoutPlanHandler);
router.put('/plans/:id', updateWorkoutPlanHandler);
router.delete('/plans/:id', deleteWorkoutPlanHandler);
router.post('/plans/:id/apply-template', applyWorkoutTemplateHandler);

router.get('/logs', listWorkoutLogsHandler);
router.post('/logs', createWorkoutLogHandler);
router.put('/logs/:id', updateWorkoutLogHandler);
router.delete('/logs/:id', deleteWorkoutLogHandler);

router.get('/progress', getExerciseProgressHandler);

export default router;
