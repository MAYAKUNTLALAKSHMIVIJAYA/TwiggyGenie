import { Router } from 'express';
import { optionalAuth } from '../middleware/auth.js';
import {
  getRestaurantById,
  getRestaurantMenu,
  searchRestaurants,
} from '../services/restaurant.service.js';

export const restaurantRouter = Router();

restaurantRouter.use(optionalAuth);

restaurantRouter.get('/', async (req, res, next) => {
  try {
    const {
      city,
      cuisine,
      diet,
      veg,
      max_price,
      maxPrice,
      min_rating,
      minRating,
      max_eta_minutes,
      maxEtaMinutes,
      is_open,
      isOpen,
      query,
      q,
      limit,
    } = req.query;

    let resolvedDiet = typeof diet === 'string' ? diet : undefined;
    if (!resolvedDiet && (veg === 'true' || veg === '1')) {
      resolvedDiet = 'veg';
    }

    const parsedOpen =
      typeof is_open === 'string'
        ? is_open === 'true'
        : typeof isOpen === 'string'
          ? isOpen === 'true'
          : undefined;

    const restaurants = await searchRestaurants(
      {
        city: typeof city === 'string' ? city : undefined,
        cuisine: typeof cuisine === 'string' ? cuisine : undefined,
        diet: resolvedDiet,
        maxPrice:
          typeof max_price === 'string'
            ? Number(max_price)
            : typeof maxPrice === 'string'
              ? Number(maxPrice)
              : undefined,
        minRating:
          typeof min_rating === 'string'
            ? Number(min_rating)
            : typeof minRating === 'string'
              ? Number(minRating)
              : undefined,
        maxEtaMinutes:
          typeof max_eta_minutes === 'string'
            ? Number(max_eta_minutes)
            : typeof maxEtaMinutes === 'string'
              ? Number(maxEtaMinutes)
              : undefined,
        isOpen: parsedOpen,
        query: typeof query === 'string' ? query : typeof q === 'string' ? q : undefined,
        limit: typeof limit === 'string' ? Math.min(120, Math.max(1, Number(limit))) : 40,
        excludeUserAllergens: Boolean(req.user),
      },
      req.user ?? null
    );

    res.json({ count: restaurants.length, restaurants });
  } catch (err) {
    next(err);
  }
});

restaurantRouter.get('/:id', async (req, res, next) => {
  try {
    const restaurant = await getRestaurantById(req.params.id, req.user ?? null);
    res.json({ restaurant });
  } catch (err) {
    next(err);
  }
});

restaurantRouter.get('/:id/menu', async (req, res, next) => {
  try {
    const menu = await getRestaurantMenu(req.params.id, req.user ?? null);
    res.json(menu);
  } catch (err) {
    next(err);
  }
});
