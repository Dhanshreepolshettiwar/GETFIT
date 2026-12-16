import { Router } from 'express';
import {
  createMeasurementHandler,
  createStepHandler,
  createWaterHandler,
  createWeightHandler,
  deleteMeasurementHandler,
  deleteStepHandler,
  deleteWaterHandler,
  deleteWeightHandler,
  getStepsHandler,
  getWaterHandler,
  getWeightOverviewHandler,
  updateMeasurementHandler,
  updateStepHandler,
  updateWaterHandler,
  updateWeightHandler,
} from '../controllers/trackingController';
import { requireAuth } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

router.get('/water', getWaterHandler);
router.post('/water', createWaterHandler);
router.put('/water/:id', updateWaterHandler);
router.delete('/water/:id', deleteWaterHandler);

router.get('/weight', getWeightOverviewHandler);
router.post('/weight', createWeightHandler);
router.put('/weight/:id', updateWeightHandler);
router.delete('/weight/:id', deleteWeightHandler);

router.post('/measurements', createMeasurementHandler);
router.put('/measurements/:id', updateMeasurementHandler);
router.delete('/measurements/:id', deleteMeasurementHandler);

router.get('/steps', getStepsHandler);
router.post('/steps', createStepHandler);
router.put('/steps/:id', updateStepHandler);
router.delete('/steps/:id', deleteStepHandler);

export default router;
