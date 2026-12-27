import { Router } from 'express';
import { updateProfileSchema } from '@twiggy/shared';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import { getUserProfile, updateUserProfile } from '../services/profile.service.js';

export const profileRouter = Router();

profileRouter.use(requireAuth);

profileRouter.get('/', async (req, res, next) => {
  try {
    const profile = await getUserProfile(req.user!.id);
    res.json({ profile });
  } catch (err) {
    next(err);
  }
});

profileRouter.put('/', validateBody(updateProfileSchema), async (req, res, next) => {
  try {
    const profile = await updateUserProfile(req.user!.id, req.body);
    res.json({ profile });
  } catch (err) {
    next(err);
  }
});
