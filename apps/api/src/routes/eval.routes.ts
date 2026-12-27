import { Router } from 'express';
import { evalTokenSchema } from '@twiggy/shared';
import { validateBody } from '../middleware/validate.js';
import { createEvalUserAndToken } from '../services/auth.service.js';

export const evalRouter = Router();

// MANDATORY evaluation token endpoint:
// Creates a fresh isolated user with the requested diet/allergens/city/budget
// and returns a valid bearer token accepted by both REST API and /mcp.
evalRouter.post('/token', validateBody(evalTokenSchema), async (req, res, next) => {
  try {
    const { token, user } = await createEvalUserAndToken(req.body);
    res.status(201).json({
      token,
      user: {
        id: user.id,
        city: user.city,
        diet: user.diet,
        allergens: user.allergens,
        budget: user.defaultBudget,
      },
    });
  } catch (err) {
    next(err);
  }
});
