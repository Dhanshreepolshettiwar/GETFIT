import { Router } from 'express';
import {
  createMemberHandler,
  getSettingsHandler,
  updateAccessHandler,
  updateMemberStatusHandler,
  updateProfileHandler,
  updateTargetsHandler,
} from '../controllers/settingsController';
import { requireAuth, requireOwner } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

router.get('/', getSettingsHandler);
router.put('/profile', updateProfileHandler);
router.put('/targets', updateTargetsHandler);
router.put('/access', requireOwner, updateAccessHandler);
router.post('/users', requireOwner, createMemberHandler);
router.patch('/users/:id', requireOwner, updateMemberStatusHandler);

export default router;
