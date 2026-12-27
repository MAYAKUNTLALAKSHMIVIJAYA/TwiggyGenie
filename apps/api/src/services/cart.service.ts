import {
  ERROR_CODES,
  HIGH_TOTAL_THRESHOLD,
  calculateDeliveryEta,
  calculateDeliveryFee,
  findAllergenConflicts,
  isDishAllowedForDiet,
  type CartDTO,
  type CartItemDTO,
  type UserProfile,
  type VegType,
} from '@twiggy/shared';
import { env } from '../config/env.js';
import { getDb, newId, type QueryExecutor } from '../db/client.js';
import { AppError } from '../utils/errors.js';

interface JoinedCartItemRow {
  id: string;
  cartId: string;
  dishId: string;
  quantity: number;
  unitPrice: number;
  dishName: string;
  vegType: string;
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string[];
  prepMinutes: number;
  currentPrice: number;
  dishRestaurantId: string;
}

interface RestaurantMiniRow {
  id: string;
  name: string;
  city: string;
  latitude: number;
  longitude: number;
  isOpen: boolean;
}

interface DishJoinRow {
  id: string;
  restaurantId: string;
  name: string;
  vegType: string;
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string[];
  price: number;
  prepMinutes: number;
  rating: number;
  restaurantName: string;
  restaurantIsOpen: boolean;
  restaurantCity: string;
  restaurantLat: number;
  restaurantLng: number;
}

export async function getOrCreateActiveCart(
  userId: string,
  executor?: QueryExecutor
): Promise<{ id: string; userId: string; restaurantId: string | null; status: string; updatedAt: string | Date }> {
  const db = executor ?? (await getDb());
  const existing = await db.query<{
    id: string;
    userId: string;
    restaurantId: string | null;
    status: string;
    updatedAt: string | Date;
  }>(
    `SELECT "id","userId","restaurantId","status","updatedAt"
     FROM "Cart"
     WHERE "userId" = $1 AND "status" = 'ACTIVE'
     ORDER BY "updatedAt" DESC
     LIMIT 1`,
    [userId]
  );

  if (existing.rows[0]) return existing.rows[0];

  const id = newId('cart');
  const created = await db.query<{
    id: string;
    userId: string;
    restaurantId: string | null;
    status: string;
    updatedAt: string | Date;
  }>(
    `INSERT INTO "Cart" ("id","userId","restaurantId","status")
     VALUES ($1,$2,NULL,'ACTIVE')
     RETURNING "id","userId","restaurantId","status","updatedAt"`,
    [id, userId]
  );
  return created.rows[0];
}

export async function buildCartDTO(user: UserProfile, executor?: QueryExecutor): Promise<CartDTO> {
  const db = executor ?? (await getDb());
  const cart = await getOrCreateActiveCart(user.id, db);

  const itemsRes = await db.query<JoinedCartItemRow>(
    `SELECT ci."id", ci."cartId", ci."dishId", ci."quantity", ci."unitPrice",
            d."name" AS "dishName", d."vegType", d."jainFriendly", d."spiceLevel",
            d."allergens", d."prepMinutes", d."price" AS "currentPrice", d."restaurantId" AS "dishRestaurantId"
     FROM "CartItem" ci
     JOIN "Dish" d ON d."id" = ci."dishId"
     WHERE ci."cartId" = $1
     ORDER BY ci."id" ASC`,
    [cart.id]
  );

  let restaurant: RestaurantMiniRow | null = null;
  const activeRestId = cart.restaurantId ?? itemsRes.rows[0]?.dishRestaurantId ?? null;
  if (activeRestId) {
    const restRes = await db.query<RestaurantMiniRow>(
      `SELECT "id","name","city","latitude","longitude","isOpen" FROM "Restaurant" WHERE "id" = $1`,
      [activeRestId]
    );
    restaurant = restRes.rows[0] ?? null;
  }

  const items: CartItemDTO[] = itemsRes.rows.map((r) => {
    const unitPrice = Number(r.currentPrice); // Always reflect authoritative DB price
    const quantity = Number(r.quantity);
    return {
      id: r.id,
      cartId: r.cartId,
      dishId: r.dishId,
      dishName: r.dishName,
      vegType: r.vegType as VegType,
      jainFriendly: Boolean(r.jainFriendly),
      spiceLevel: Number(r.spiceLevel),
      allergens: Array.isArray(r.allergens) ? r.allergens : [],
      prepMinutes: Number(r.prepMinutes),
      quantity,
      unitPrice,
      lineTotal: unitPrice * quantity,
    };
  });

  const subtotal = items.reduce((sum, i) => sum + i.lineTotal, 0);
  const deliveryFee = calculateDeliveryFee(subtotal);
  const total = subtotal + deliveryFee;
  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);

  let estimatedDeliveryMinutes: number | null = null;
  let etaSource: 'exact_coordinates' | 'city_fallback' | null = null;
  if (restaurant && items.length > 0) {
    const maxPrep = Math.max(...items.map((i) => i.prepMinutes));
    const eta = calculateDeliveryEta({
      restaurantLat: Number(restaurant.latitude),
      restaurantLng: Number(restaurant.longitude),
      restaurantCity: restaurant.city,
      userLat: user.lat,
      userLng: user.lng,
      prepMinutes: maxPrep,
      speedKmph: env.DELIVERY_SPEED_KMPH,
      minTravelMinutes: env.DELIVERY_MIN_TRAVEL_MINUTES,
    });
    estimatedDeliveryMinutes = eta.estimatedDeliveryMinutes;
    etaSource = eta.etaSource;
  }

  return {
    id: cart.id,
    userId: user.id,
    status: cart.status,
    restaurantId: restaurant?.id ?? null,
    restaurantName: restaurant?.name ?? null,
    restaurantIsOpen: restaurant ? Boolean(restaurant.isOpen) : null,
    items,
    itemCount,
    subtotal,
    deliveryFee,
    total,
    estimatedDeliveryMinutes,
    etaSource,
    requiresHighTotalAcknowledgement: total > HIGH_TOTAL_THRESHOLD,
    updatedAt:
      cart.updatedAt instanceof Date ? cart.updatedAt.toISOString() : String(cart.updatedAt),
  };
}

export async function viewCart(user: UserProfile): Promise<CartDTO> {
  return buildCartDTO(user);
}

export async function validateDishSafetyForUser(
  dish: {
    id: string;
    name: string;
    vegType: string;
    jainFriendly: boolean;
    allergens: string[];
    restaurantName: string;
    restaurantIsOpen: boolean;
  },
  user: UserProfile
): Promise<void> {
  if (!dish.restaurantIsOpen) {
    throw AppError.badRequest(
      ERROR_CODES.RESTAURANT_CLOSED,
      `Restaurant "${dish.restaurantName}" is currently closed and cannot accept orders.`
    );
  }

  const dietCheck = isDishAllowedForDiet(
    { vegType: dish.vegType, jainFriendly: dish.jainFriendly },
    user.diet
  );
  if (!dietCheck.allowed) {
    throw AppError.badRequest(
      ERROR_CODES.DIET_VIOLATION,
      `Cannot add "${dish.name}" (${dish.id}): ${dietCheck.reason}`,
      { dishId: dish.id, userDiet: user.diet, vegType: dish.vegType, jainFriendly: dish.jainFriendly }
    );
  }

  const allergenConflicts = findAllergenConflicts(dish.allergens, user.allergens);
  if (allergenConflicts.length > 0) {
    throw AppError.badRequest(
      ERROR_CODES.ALLERGEN_VIOLATION,
      `Cannot add "${dish.name}" (${dish.id}): contains allergen(s) [${allergenConflicts.join(', ')}] matching your profile restrictions.`,
      { dishId: dish.id, conflicts: allergenConflicts }
    );
  }
}

export async function addToCart(
  user: UserProfile,
  dishId: string,
  quantity: number,
  options: { replaceCart?: boolean } = {}
): Promise<CartDTO> {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
    throw AppError.badRequest(
      ERROR_CODES.VALIDATION_ERROR,
      'Quantity must be a whole number between 1 and 50.'
    );
  }

  const db = await getDb();
  const dishRes = await db.query<DishJoinRow>(
    `SELECT d."id", d."restaurantId", d."name", d."vegType", d."jainFriendly",
            d."spiceLevel", d."allergens", d."price", d."prepMinutes", d."rating",
            r."name" AS "restaurantName", r."isOpen" AS "restaurantIsOpen",
            r."city" AS "restaurantCity", r."latitude" AS "restaurantLat", r."longitude" AS "restaurantLng"
     FROM "Dish" d
     JOIN "Restaurant" r ON r."id" = d."restaurantId"
     WHERE UPPER(d."id") = UPPER($1)`,
    [dishId.trim()]
  );

  const dish = dishRes.rows[0];
  if (!dish) {
    throw AppError.notFound(`Dish "${dishId}" not found.`);
  }

  // Enforce closed restaurant, diet, and allergen rules in backend
  await validateDishSafetyForUser(dish, user);

  await db.transaction(async (tx) => {
    const cart = await getOrCreateActiveCart(user.id, tx);

    const existingItems = await tx.query<{ id: string; dishId: string; quantity: number }>(
      `SELECT "id","dishId","quantity" FROM "CartItem" WHERE "cartId" = $1`,
      [cart.id]
    );

    if (
      cart.restaurantId &&
      cart.restaurantId !== dish.restaurantId &&
      existingItems.rows.length > 0
    ) {
      if (!options.replaceCart) {
        throw AppError.conflict(
          ERROR_CODES.MULTI_RESTAURANT_CONFLICT,
          `Your cart already contains items from restaurant ${cart.restaurantId}. You can only order from one restaurant at a time. Clear or replace your cart to add "${dish.name}" from ${dish.restaurantName}.`,
          { currentRestaurantId: cart.restaurantId, requestedRestaurantId: dish.restaurantId }
        );
      }
      await tx.query(`DELETE FROM "CartItem" WHERE "cartId" = $1`, [cart.id]);
    }

    const existingDishItem = existingItems.rows.find((i) => i.dishId === dish.id);
    if (existingDishItem && !options.replaceCart) {
      const nextQty = existingDishItem.quantity + quantity;
      if (nextQty > 50) {
        throw AppError.badRequest(
          ERROR_CODES.VALIDATION_ERROR,
          'Maximum quantity per dish in a single order is 50.'
        );
      }
      await tx.query(
        `UPDATE "CartItem" SET "quantity" = $1, "unitPrice" = $2 WHERE "id" = $3`,
        [nextQty, dish.price, existingDishItem.id]
      );
    } else {
      await tx.query(
        `INSERT INTO "CartItem" ("id","cartId","dishId","quantity","unitPrice")
         VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT ("cartId","dishId") DO UPDATE SET "quantity" = EXCLUDED."quantity", "unitPrice" = EXCLUDED."unitPrice"`,
        [newId('ci'), cart.id, dish.id, quantity, dish.price]
      );
    }

    await tx.query(
      `UPDATE "Cart" SET "restaurantId" = $1, "updatedAt" = NOW() WHERE "id" = $2`,
      [dish.restaurantId, cart.id]
    );
  });

  return buildCartDTO(user);
}

export async function updateCartItemQuantity(
  user: UserProfile,
  itemId: string,
  quantity: number
): Promise<CartDTO> {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
    throw AppError.badRequest(
      ERROR_CODES.VALIDATION_ERROR,
      'Quantity must be a whole number between 1 and 50.'
    );
  }

  const db = await getDb();
  const rowRes = await db.query<{ id: string; cartId: string; userId: string; dishId: string }>(
    `SELECT ci."id", ci."cartId", c."userId", ci."dishId"
     FROM "CartItem" ci
     JOIN "Cart" c ON c."id" = ci."cartId"
     WHERE ci."id" = $1`,
    [itemId]
  );

  const item = rowRes.rows[0];
  if (!item) {
    throw AppError.notFound('Cart item not found.');
  }
  if (item.userId !== user.id) {
    throw AppError.forbidden('You do not have permission to modify another user\'s cart.');
  }

  // Re-fetch dish to sync authoritative unitPrice and validate restaurant/diet/allergens
  const dishRes = await db.query<DishJoinRow>(
    `SELECT d."id", d."restaurantId", d."name", d."vegType", d."jainFriendly",
            d."spiceLevel", d."allergens", d."price", d."prepMinutes", d."rating",
            r."name" AS "restaurantName", r."isOpen" AS "restaurantIsOpen",
            r."city" AS "restaurantCity", r."latitude" AS "restaurantLat", r."longitude" AS "restaurantLng"
     FROM "Dish" d
     JOIN "Restaurant" r ON r."id" = d."restaurantId"
     WHERE d."id" = $1`,
    [item.dishId]
  );
  if (dishRes.rows[0]) {
    await validateDishSafetyForUser(dishRes.rows[0], user);
    await db.query(
      `UPDATE "CartItem" SET "quantity" = $1, "unitPrice" = $2 WHERE "id" = $3`,
      [quantity, dishRes.rows[0].price, item.id]
    );
    await db.query(`UPDATE "Cart" SET "updatedAt" = NOW() WHERE "id" = $1`, [item.cartId]);
  }

  return buildCartDTO(user);
}

export async function removeCartItem(user: UserProfile, itemId: string): Promise<CartDTO> {
  const db = await getDb();
  const rowRes = await db.query<{ id: string; cartId: string; userId: string }>(
    `SELECT ci."id", ci."cartId", c."userId"
     FROM "CartItem" ci
     JOIN "Cart" c ON c."id" = ci."cartId"
     WHERE ci."id" = $1`,
    [itemId]
  );

  const item = rowRes.rows[0];
  if (!item) {
    throw AppError.notFound('Cart item not found.');
  }
  if (item.userId !== user.id) {
    throw AppError.forbidden('You do not have permission to modify another user\'s cart.');
  }

  await db.transaction(async (tx) => {
    await tx.query(`DELETE FROM "CartItem" WHERE "id" = $1`, [item.id]);
    const remaining = await tx.query<{ count: string | number }>(
      `SELECT COUNT(*)::int AS count FROM "CartItem" WHERE "cartId" = $1`,
      [item.cartId]
    );
    if (Number(remaining.rows[0]?.count ?? 0) === 0) {
      await tx.query(
        `UPDATE "Cart" SET "restaurantId" = NULL, "updatedAt" = NOW() WHERE "id" = $1`,
        [item.cartId]
      );
    } else {
      await tx.query(`UPDATE "Cart" SET "updatedAt" = NOW() WHERE "id" = $1`, [item.cartId]);
    }
  });

  return buildCartDTO(user);
}

export async function clearCart(user: UserProfile): Promise<CartDTO> {
  const db = await getDb();
  const cart = await getOrCreateActiveCart(user.id);
  await db.transaction(async (tx) => {
    await tx.query(`DELETE FROM "CartItem" WHERE "cartId" = $1`, [cart.id]);
    await tx.query(
      `UPDATE "Cart" SET "restaurantId" = NULL, "updatedAt" = NOW() WHERE "id" = $1`,
      [cart.id]
    );
  });
  return buildCartDTO(user);
}
