import { Router } from 'express';
import {
  createHabitHandler,
  deleteHabitHandler,
  listHabitsHandler,
  seedStarterHabitsHandler,
  toggleHabitHandler,
  updateHabitHandler,
} from '../controllers/habitController';
import { requireAuth } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

router.get('/', listHabitsHandler);
router.post('/', createHabitHandler);
router.post('/starter-pack', seedStarterHabitsHandler);
router.put('/:id', updateHabitHandler);
router.delete('/:id', deleteHabitHandler);
router.post('/:id/toggle', toggleHabitHandler);

export default router;
