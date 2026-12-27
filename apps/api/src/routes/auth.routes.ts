import { Router } from 'express';
import { loginSchema, signupSchema } from '@twiggy/shared';
import { validateBody } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { loginUser, signupUser } from '../services/auth.service.js';

export const authRouter = Router();

authRouter.post('/signup', validateBody(signupSchema), async (req, res, next) => {
  try {
    const result = await signupUser(req.body);
    res.status(201).json(result);
  } catch (err) {
    next(err);
  }
});

authRouter.post('/login', validateBody(loginSchema), async (req, res, next) => {
  try {
    const result = await loginUser(req.body);
    res.json(result);
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', (_req, res) => {
  res.json({ ok: true, message: 'Logged out successfully. Clear your bearer token on the client.' });
});

authRouter.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});
