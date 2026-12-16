import { Router } from 'express';
import {
  addGroceryItemHandler,
  deleteGroceryItemHandler,
  deleteGroceryListHandler,
  generateGroceryListHandler,
  getGroceryListHandler,
  listGroceryListsHandler,
  updateGroceryItemHandler,
} from '../controllers/groceryController';
import { requireAuth } from '../middleware/auth';

const router = Router();
router.use(requireAuth);

router.get('/', listGroceryListsHandler);
router.post('/generate', generateGroceryListHandler);
router.get('/:id', getGroceryListHandler);
router.delete('/:id', deleteGroceryListHandler);
router.post('/:id/items', addGroceryItemHandler);
router.put('/:id/items/:itemId', updateGroceryItemHandler);
router.delete('/:id/items/:itemId', deleteGroceryItemHandler);

export default router;
