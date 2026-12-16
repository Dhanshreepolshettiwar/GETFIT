import { Request, Response } from 'express';
import { z } from 'zod';
import { asyncHandler } from '../middleware/errorHandler';
import {
  addManualGroceryItem,
  deleteGroceryItem,
  deleteGroceryList,
  generateGroceryListFromPlan,
  getGroceryListById,
  listGroceryLists,
  updateGroceryItem,
} from '../services/groceryService';
import { GROCERY_CATEGORIES, GroceryCategory } from '../../../shared/types';

const groceryCatEnum = z.enum(
  GROCERY_CATEGORIES as [GroceryCategory, ...GroceryCategory[]]
);

export const listGroceryListsHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const lists = await listGroceryLists(req.user!.id);
    res.json({ lists });
  }
);

export const getGroceryListHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const list = await getGroceryListById(req.user!.id, String(req.params.id));
    res.json({ list });
  }
);

export const generateGroceryListHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = z.object({ plan_id: z.string().uuid() }).parse(req.body);
    const list = await generateGroceryListFromPlan(req.user!.id, body.plan_id);
    res.status(201).json({ list });
  }
);

export const addGroceryItemHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = z
      .object({
        item_name: z.string().trim().min(1).max(160),
        category: groceryCatEnum,
        quantity_value: z.number().positive().max(100000),
        unit: z.string().trim().min(1).max(30).default('g'),
        notes: z.string().max(300).nullable().optional(),
      })
      .parse(req.body);
    const list = await addManualGroceryItem(
      req.user!.id,
      String(req.params.id),
      body
    );
    res.status(201).json({ list });
  }
);

export const updateGroceryItemHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const body = z
      .object({
        item_name: z.string().trim().min(1).max(160).optional(),
        category: groceryCatEnum.optional(),
        quantity_value: z.number().positive().max(100000).optional(),
        unit: z.string().trim().min(1).max(30).optional(),
        is_purchased: z.boolean().optional(),
        notes: z.string().max(300).nullable().optional(),
      })
      .parse(req.body);
    const list = await updateGroceryItem(
      req.user!.id,
      String(req.params.id),
      String(req.params.itemId),
      body
    );
    res.json({ list });
  }
);

export const deleteGroceryItemHandler = asyncHandler(
  async (req: Request, res: Response) => {
    const list = await deleteGroceryItem(
      req.user!.id,
      String(req.params.id),
      String(req.params.itemId)
    );
    res.json({ list });
  }
);

export const deleteGroceryListHandler = asyncHandler(
  async (req: Request, res: Response) => {
    await deleteGroceryList(req.user!.id, String(req.params.id));
    res.json({ ok: true });
  }
);
