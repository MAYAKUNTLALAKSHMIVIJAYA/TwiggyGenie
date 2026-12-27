import { Router } from 'express';
import { addCartItemSchema, updateCartItemSchema } from '@twiggy/shared';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import {
  addToCart,
  clearCart,
  removeCartItem,
  updateCartItemQuantity,
  viewCart,
} from '../services/cart.service.js';

export const cartRouter = Router();

cartRouter.use(requireAuth);

cartRouter.get('/', async (req, res, next) => {
  try {
    const cart = await viewCart(req.user!);
    res.json({ cart });
  } catch (err) {
    next(err);
  }
});

cartRouter.post('/items', validateBody(addCartItemSchema), async (req, res, next) => {
  try {
    const dishId = req.body.dishId ?? req.body.dish_id;
    const cart = await addToCart(req.user!, dishId, req.body.quantity ?? 1, {
      replaceCart: req.body.replaceCart,
    });
    res.status(201).json({ cart });
  } catch (err) {
    next(err);
  }
});

cartRouter.put('/items/:itemId', validateBody(updateCartItemSchema), async (req, res, next) => {
  try {
    const cart = await updateCartItemQuantity(req.user!, String(req.params.itemId), req.body.quantity);
    res.json({ cart });
  } catch (err) {
    next(err);
  }
});

cartRouter.delete('/items/:itemId', async (req, res, next) => {
  try {
    const cart = await removeCartItem(req.user!, String(req.params.itemId));
    res.json({ cart });
  } catch (err) {
    next(err);
  }
});

cartRouter.delete('/', async (req, res, next) => {
  try {
    const cart = await clearCart(req.user!);
    res.json({ cart });
  } catch (err) {
    next(err);
  }
});
