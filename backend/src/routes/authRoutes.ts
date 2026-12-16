import { Router } from 'express';
import {
  changePasswordHandler,
  getStatusHandler,
  loginHandler,
  logoutHandler,
  meHandler,
  registerHandler,
  setupHandler,
} from '../controllers/authController';
import { requireAuth } from '../middleware/auth';

const router = Router();

router.get('/setup-status', getStatusHandler);
router.post('/setup', setupHandler);
router.post('/register', registerHandler);
router.post('/login', loginHandler);
router.post('/logout', requireAuth, logoutHandler);
router.get('/me', requireAuth, meHandler);
router.post('/change-password', requireAuth, changePasswordHandler);

export default router;
