import {
  CANCELLABLE_STATUSES,
  CONFIRMATION_TTL_MS,
  ERROR_CODES,
  HIGH_TOTAL_THRESHOLD,
  calculateDeliveryEta,
  calculateDeliveryFee,
  computeCartSnapshotHash,
  generateConfirmationId,
  orderProgressPercent,
  type CartSnapshot,
  type CartSnapshotItem,
  type OrderDTO,
  type OrderPreviewDTO,
  type OrderStatus,
  type UserProfile,
} from '@twiggy/shared';
import { env } from '../config/env.js';
import { getDb, newId, type QueryExecutor } from '../db/client.js';
import { AppError } from '../utils/errors.js';
import { buildCartDTO, validateDishSafetyForUser } from './cart.service.js';
import { emitOrderEvent } from '../simulator/orderSimulator.js';

interface OrderRow {
  id: string;
  userId: string;
  restaurantId: string;
  restaurantName: string;
  status: string;
  deliveryAddress: string;
  deliveryInstructions: string | null;
  subtotal: number;
  deliveryFee: number;
  total: number;
  estimatedDeliveryMinutes: number;
  cancelReason: string | null;
  createdAt: string | Date;
  updatedAt: string | Date;
}

interface OrderItemRow {
  id: string;
  orderId: string;
  dishId: string;
  dishNameSnapshot: string;
  quantity: number;
  unitPrice: number;
}

interface ConfirmationRow {
  id: string;
  userId: string;
  cartId: string;
  restaurantId: string;
  cartSnapshot: CartSnapshot;
  subtotal: number;
  deliveryFee: number;
  total: number;
  deliveryInstructions: string | null;
  acknowledgedHighTotal: boolean;
  expiresAt: string | Date;
  usedAt: string | Date | null;
  createdAt: string | Date;
}

async function fetchOrderDTO(
  orderId: string,
  executor?: QueryExecutor
): Promise<OrderDTO | null> {
  const db = executor ?? (await getDb());
  const orderRes = await db.query<OrderRow>(
    `SELECT o.*, r."name" AS "restaurantName"
     FROM "Order" o
     JOIN "Restaurant" r ON r."id" = o."restaurantId"
     WHERE o."id" = $1`,
    [orderId]
  );
  const row = orderRes.rows[0];
  if (!row) return null;

  const itemsRes = await db.query<OrderItemRow>(
    `SELECT * FROM "OrderItem" WHERE "orderId" = $1 ORDER BY "id" ASC`,
    [orderId]
  );

  const status = row.status as OrderStatus;
  return {
    id: row.id,
    userId: row.userId,
    restaurantId: row.restaurantId,
    restaurantName: row.restaurantName,
    status,
    deliveryAddress: row.deliveryAddress,
    deliveryInstructions: row.deliveryInstructions,
    subtotal: Number(row.subtotal),
    deliveryFee: Number(row.deliveryFee),
    total: Number(row.total),
    estimatedDeliveryMinutes: Number(row.estimatedDeliveryMinutes),
    cancelReason: row.cancelReason,
    items: itemsRes.rows.map((i) => ({
      id: i.id,
      dishId: i.dishId,
      dishNameSnapshot: i.dishNameSnapshot,
      quantity: Number(i.quantity),
      unitPrice: Number(i.unitPrice),
      lineTotal: Number(i.unitPrice) * Number(i.quantity),
    })),
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
    updatedAt: row.updatedAt instanceof Date ? row.updatedAt.toISOString() : String(row.updatedAt),
    canCancel: CANCELLABLE_STATUSES.includes(status),
    progressPercent: orderProgressPercent(status),
  };
}

export async function previewOrder(
  user: UserProfile,
  options: { deliveryInstructions?: string; acknowledgeHighTotal?: boolean } = {}
): Promise<OrderPreviewDTO> {
  const db = await getDb();
  const cart = await buildCartDTO(user);

  if (cart.items.length === 0 || !cart.restaurantId) {
    throw AppError.badRequest(ERROR_CODES.EMPTY_CART, 'Your cart is empty. Add items before previewing an order.');
  }

  // Revalidate restaurant status and every single item's diet & allergen rules against fresh DB rows
  const restRes = await db.query<{
    id: string;
    name: string;
    city: string;
    latitude: number;
    longitude: number;
    isOpen: boolean;
  }>(
    `SELECT "id","name","city","latitude","longitude","isOpen" FROM "Restaurant" WHERE "id" = $1`,
    [cart.restaurantId]
  );
  const restaurant = restRes.rows[0];
  if (!restaurant) {
    throw AppError.notFound('Restaurant for cart items not found.');
  }
  if (!restaurant.isOpen) {
    throw AppError.badRequest(
      ERROR_CODES.RESTAURANT_CLOSED,
      `Restaurant "${restaurant.name}" is currently closed and cannot accept orders.`
    );
  }

  const dishIds = cart.items.map((i) => i.dishId);
  const dishRows = await db.query<{
    id: string;
    name: string;
    vegType: string;
    jainFriendly: boolean;
    allergens: string[];
    price: number;
    prepMinutes: number;
  }>(
    `SELECT "id","name","vegType","jainFriendly","allergens","price","prepMinutes" FROM "Dish" WHERE "id" = ANY($1::text[])`,
    [dishIds]
  );
  const dishMap = new Map(dishRows.rows.map((d) => [d.id, d]));

  const snapshotItems: CartSnapshotItem[] = [];
  let maxPrep = 10;

  for (const item of cart.items) {
    const freshDish = dishMap.get(item.dishId);
    if (!freshDish) {
      throw AppError.notFound(`Dish "${item.dishId}" is no longer available.`);
    }
    await validateDishSafetyForUser(
      {
        id: freshDish.id,
        name: freshDish.name,
        vegType: freshDish.vegType,
        jainFriendly: freshDish.jainFriendly,
        allergens: freshDish.allergens,
        restaurantName: restaurant.name,
        restaurantIsOpen: restaurant.isOpen,
      },
      user
    );
    const price = Number(freshDish.price);
    maxPrep = Math.max(maxPrep, Number(freshDish.prepMinutes));
    snapshotItems.push({
      dishId: freshDish.id,
      dishName: freshDish.name,
      quantity: item.quantity,
      unitPrice: price,
    });
  }

  const subtotal = snapshotItems.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  const deliveryFee = calculateDeliveryFee(subtotal);
  const total = subtotal + deliveryFee;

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

  const requiresHighTotalAck = total > HIGH_TOTAL_THRESHOLD;
  const acknowledgedHighTotal = Boolean(options.acknowledgeHighTotal);
  const budgetExceeded = total > user.defaultBudget;

  const warnings: string[] = [];
  if (budgetExceeded) {
    warnings.push(
      `Order total ₹${total} exceeds your default budget of ₹${user.defaultBudget}.`
    );
  }
  if (requiresHighTotalAck && !acknowledgedHighTotal) {
    warnings.push(
      `Order total ₹${total} exceeds the ₹${HIGH_TOTAL_THRESHOLD} safety threshold. Please explicitly acknowledge the higher total before confirming.`
    );
  }
  if (eta.etaSource === 'city_fallback') {
    warnings.push(
      'Delivery ETA uses a city-level travel estimate because exact coordinates are not set on your delivery address.'
    );
  }

  const hash = computeCartSnapshotHash(cart.id, restaurant.id, snapshotItems, user.address);
  const snapshot: CartSnapshot = {
    cartId: cart.id,
    restaurantId: restaurant.id,
    items: snapshotItems,
    subtotal,
    deliveryFee,
    total,
    deliveryAddress: user.address,
    hash,
  };

  const confirmationId = generateConfirmationId();
  const expiresAt = new Date(Date.now() + CONFIRMATION_TTL_MS);
  const deliveryInstructions = options.deliveryInstructions?.trim() || null;

  await db.query(
    `INSERT INTO "OrderConfirmation"
     ("id","userId","cartId","restaurantId","cartSnapshot","subtotal","deliveryFee","total","deliveryInstructions","acknowledgedHighTotal","expiresAt")
     VALUES ($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9,$10,$11)`,
    [
      confirmationId,
      user.id,
      cart.id,
      restaurant.id,
      JSON.stringify(snapshot),
      subtotal,
      deliveryFee,
      total,
      deliveryInstructions,
      acknowledgedHighTotal,
      expiresAt.toISOString(),
    ]
  );

  return {
    confirmationId,
    expiresAt: expiresAt.toISOString(),
    restaurantId: restaurant.id,
    restaurantName: restaurant.name,
    deliveryAddress: user.address,
    deliveryInstructions,
    items: snapshotItems,
    subtotal,
    deliveryFee,
    total,
    estimatedDeliveryMinutes: eta.estimatedDeliveryMinutes,
    etaSource: eta.etaSource,
    requiresHighTotalAcknowledgement: requiresHighTotalAck,
    acknowledgedHighTotal,
    budgetExceeded,
    userBudget: user.defaultBudget,
    warnings,
  };
}

export async function placeOrder(
  user: UserProfile,
  confirmationId: string
): Promise<OrderDTO> {
  if (!confirmationId || typeof confirmationId !== 'string' || confirmationId.trim().length < 5) {
    throw AppError.badRequest(
      ERROR_CODES.INVALID_CONFIRMATION,
      'A valid confirmation ID from preview_order is required before placing an order.'
    );
  }

  const db = await getDb();

  const placedOrder = await db.transaction(async (tx) => {
    // 1. Fetch & lock confirmation row
    const confRes = await tx.query<ConfirmationRow>(
      `SELECT * FROM "OrderConfirmation" WHERE "id" = $1 FOR UPDATE`,
      [confirmationId.trim()]
    );
    const conf = confRes.rows[0];
    if (!conf) {
      throw AppError.badRequest(
        ERROR_CODES.INVALID_CONFIRMATION,
        'Invalid confirmation ID. Call preview_order first to generate a valid confirmation.'
      );
    }

    // 2. Enforce strict ownership
    if (conf.userId !== user.id) {
      throw AppError.forbidden(
        'This confirmation ID belongs to another user and cannot be used.'
      );
    }

    // 3. Enforce single use
    if (conf.usedAt) {
      throw AppError.conflict(
        ERROR_CODES.CONFIRMATION_ALREADY_USED,
        'This confirmation ID has already been used. Call preview_order to generate a new confirmation.'
      );
    }

    // 4. Enforce expiry
    const expiresAtMs = new Date(conf.expiresAt).getTime();
    if (Date.now() > expiresAtMs) {
      throw AppError.badRequest(
        ERROR_CODES.EXPIRED_CONFIRMATION,
        'This confirmation has expired. Please call preview_order again to review and confirm your order.'
      );
    }

    // 5. Enforce > ₹2,000 explicit acknowledgement
    if (Number(conf.total) > HIGH_TOTAL_THRESHOLD && !conf.acknowledgedHighTotal) {
      throw AppError.badRequest(
        ERROR_CODES.HIGH_TOTAL_CONFIRMATION_REQUIRED,
        `Order total ₹${conf.total} exceeds ₹${HIGH_TOTAL_THRESHOLD}. Explicit acknowledgement of the high total is required. Call preview_order with acknowledge_high_total=true after user confirmation.`
      );
    }

    // 6. Rebuild current cart state & verify snapshot matches EXACTLY
    const currentCart = await buildCartDTO(user, tx);
    if (currentCart.items.length === 0 || !currentCart.restaurantId) {
      throw AppError.badRequest(
        ERROR_CODES.EMPTY_CART,
        'Your cart is empty. Cannot place order.'
      );
    }
    if (currentCart.id !== conf.cartId || currentCart.restaurantId !== conf.restaurantId) {
      throw AppError.conflict(
        ERROR_CODES.CART_MODIFIED,
        'Your cart was modified after the order preview. Please call preview_order again to review the updated order.'
      );
    }

    const currentSnapshotItems: CartSnapshotItem[] = currentCart.items.map((i) => ({
      dishId: i.dishId,
      dishName: i.dishName,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
    }));
    const currentHash = computeCartSnapshotHash(
      currentCart.id,
      currentCart.restaurantId,
      currentSnapshotItems,
      user.address
    );

    const savedSnapshot = conf.cartSnapshot;
    if (!savedSnapshot || currentHash !== savedSnapshot.hash) {
      throw AppError.conflict(
        ERROR_CODES.CART_MODIFIED,
        'Your cart or delivery details changed after preview_order. Please generate a new confirmation preview.'
      );
    }

    // 7. Revalidate restaurant open status and all dish safety constraints inside the transaction
    const restRes = await tx.query<{
      id: string;
      name: string;
      city: string;
      latitude: number;
      longitude: number;
      isOpen: boolean;
    }>(
      `SELECT "id","name","city","latitude","longitude","isOpen" FROM "Restaurant" WHERE "id" = $1`,
      [currentCart.restaurantId]
    );
    const restaurant = restRes.rows[0];
    if (!restaurant || !restaurant.isOpen) {
      throw AppError.badRequest(
        ERROR_CODES.RESTAURANT_CLOSED,
        `Restaurant "${restaurant?.name ?? currentCart.restaurantId}" is currently closed and cannot accept orders.`
      );
    }

    const dishIds = currentCart.items.map((i) => i.dishId);
    const freshDishesRes = await tx.query<{
      id: string;
      name: string;
      vegType: string;
      jainFriendly: boolean;
      allergens: string[];
      price: number;
      prepMinutes: number;
    }>(
      `SELECT "id","name","vegType","jainFriendly","allergens","price","prepMinutes" FROM "Dish" WHERE "id" = ANY($1::text[])`,
      [dishIds]
    );
    const freshDishMap = new Map(freshDishesRes.rows.map((d) => [d.id, d]));

    let maxPrep = 10;
    for (const item of currentCart.items) {
      const freshDish = freshDishMap.get(item.dishId);
      if (!freshDish) {
        throw AppError.notFound(`Dish "${item.dishId}" is no longer available.`);
      }
      await validateDishSafetyForUser(
        {
          id: freshDish.id,
          name: freshDish.name,
          vegType: freshDish.vegType,
          jainFriendly: freshDish.jainFriendly,
          allergens: freshDish.allergens,
          restaurantName: restaurant.name,
          restaurantIsOpen: restaurant.isOpen,
        },
        user
      );
      maxPrep = Math.max(maxPrep, Number(freshDish.prepMinutes));
    }

    const subtotal = currentSnapshotItems.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
    const deliveryFee = calculateDeliveryFee(subtotal);
    const total = subtotal + deliveryFee;

    if (total > HIGH_TOTAL_THRESHOLD && !conf.acknowledgedHighTotal) {
      throw AppError.badRequest(
        ERROR_CODES.HIGH_TOTAL_CONFIRMATION_REQUIRED,
        `Order total ₹${total} exceeds ₹${HIGH_TOTAL_THRESHOLD}. Explicit acknowledgement is required.`
      );
    }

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

    // 8. Atomically consume confirmation ID
    const consumeRes = await tx.query(
      `UPDATE "OrderConfirmation"
       SET "usedAt" = NOW()
       WHERE "id" = $1 AND "usedAt" IS NULL
       RETURNING "id"`,
      [conf.id]
    );
    if (consumeRes.rowCount === 0) {
      throw AppError.conflict(
        ERROR_CODES.CONFIRMATION_ALREADY_USED,
        'This confirmation ID has already been consumed.'
      );
    }

    // 9. Create Order & OrderItems
    const orderId = newId('ord');
    await tx.query(
      `INSERT INTO "Order"
       ("id","userId","restaurantId","status","deliveryAddress","deliveryInstructions","subtotal","deliveryFee","total","estimatedDeliveryMinutes")
       VALUES ($1,$2,$3,'PLACED',$4,$5,$6,$7,$8,$9)`,
      [
        orderId,
        user.id,
        restaurant.id,
        user.address,
        conf.deliveryInstructions,
        subtotal,
        deliveryFee,
        total,
        eta.estimatedDeliveryMinutes,
      ]
    );

    for (const item of currentSnapshotItems) {
      await tx.query(
        `INSERT INTO "OrderItem" ("id","orderId","dishId","dishNameSnapshot","quantity","unitPrice")
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [newId('oi'), orderId, item.dishId, item.dishName, item.quantity, item.unitPrice]
      );
    }

    // 10. Mark cart checked out & clear items cleanly
    await tx.query(
      `UPDATE "Cart" SET "status" = 'ORDERED', "updatedAt" = NOW() WHERE "id" = $1`,
      [currentCart.id]
    );

    const dto = await fetchOrderDTO(orderId, tx);
    return dto!;
  });

  emitOrderEvent(user.id, placedOrder);
  return placedOrder;
}

export async function listUserOrders(user: UserProfile): Promise<OrderDTO[]> {
  const db = await getDb();
  const res = await db.query<{ id: string }>(
    `SELECT "id" FROM "Order" WHERE "userId" = $1 ORDER BY "createdAt" DESC LIMIT 50`,
    [user.id]
  );
  const orders: OrderDTO[] = [];
  for (const row of res.rows) {
    const dto = await fetchOrderDTO(row.id);
    if (dto) orders.push(dto);
  }
  return orders;
}

export async function getOrderById(user: UserProfile, orderId: string): Promise<OrderDTO> {
  const dto = await fetchOrderDTO(orderId);
  if (!dto) {
    throw AppError.notFound(`Order "${orderId}" not found.`);
  }
  if (dto.userId !== user.id) {
    throw AppError.forbidden('You do not have permission to view another user\'s order.');
  }
  return dto;
}

export async function cancelOrder(
  user: UserProfile,
  orderId: string,
  reason?: string
): Promise<OrderDTO> {
  const db = await getDb();

  const updated = await db.transaction(async (tx) => {
    const existingRes = await tx.query<{ id: string; userId: string; status: string }>(
      `SELECT "id","userId","status" FROM "Order" WHERE "id" = $1 FOR UPDATE`,
      [orderId]
    );
    const existing = existingRes.rows[0];
    if (!existing) {
      throw AppError.notFound(`Order "${orderId}" not found.`);
    }
    if (existing.userId !== user.id) {
      throw AppError.forbidden('You do not have permission to cancel another user\'s order.');
    }
    if (!CANCELLABLE_STATUSES.includes(existing.status as OrderStatus)) {
      throw AppError.conflict(
        ERROR_CODES.ORDER_NOT_CANCELLABLE,
        `Order "${orderId}" cannot be cancelled while in status "${existing.status}".`
      );
    }

    await tx.query(
      `UPDATE "Order" SET "status" = 'CANCELLED', "cancelReason" = $1, "updatedAt" = NOW() WHERE "id" = $2`,
      [reason?.trim() || 'Cancelled by user', orderId]
    );

    return fetchOrderDTO(orderId, tx);
  });

  emitOrderEvent(user.id, updated!);
  return updated!;
}
