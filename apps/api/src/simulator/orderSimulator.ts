import { EventEmitter } from 'node:events';
import { ORDER_LIFECYCLE, orderProgressPercent, type OrderDTO, type OrderStatus } from '@twiggy/shared';
import { env } from '../config/env.js';
import { getDb } from '../db/client.js';

const orderEvents = new EventEmitter();
orderEvents.setMaxListeners(200);

export function emitOrderEvent(userId: string, order: OrderDTO): void {
  orderEvents.emit(`order:${userId}`, order);
}

export function subscribeOrderEvents(
  userId: string,
  handler: (order: OrderDTO) => void
): () => void {
  const channel = `order:${userId}`;
  orderEvents.on(channel, handler);
  return () => {
    orderEvents.off(channel, handler);
  };
}

let timer: NodeJS.Timeout | null = null;

export async function advanceActiveOrdersOnce(): Promise<number> {
  const db = await getDb();
  const res = await db.query<{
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
  }>(
    `SELECT o.*, r."name" AS "restaurantName"
     FROM "Order" o
     JOIN "Restaurant" r ON r."id" = o."restaurantId"
     WHERE o."status" IN ('PLACED','ACCEPTED','PREPARING','OUT_FOR_DELIVERY')
     ORDER BY o."updatedAt" ASC
     LIMIT 50`
  );

  let advanced = 0;
  for (const row of res.rows) {
    const idx = ORDER_LIFECYCLE.indexOf(row.status as OrderStatus);
    if (idx < 0 || idx >= ORDER_LIFECYCLE.length - 1) continue;
    const nextStatus = ORDER_LIFECYCLE[idx + 1];

    // Guard in SQL: never advance CANCELLED or concurrently modified orders
    const upd = await db.query<{ updatedAt: string | Date }>(
      `UPDATE "Order"
       SET "status" = $1, "updatedAt" = NOW()
       WHERE "id" = $2 AND "userId" = $3 AND "status" = $4 AND "status" != 'CANCELLED'
       RETURNING "updatedAt"`,
      [nextStatus, row.id, row.userId, row.status]
    );
    if (upd.rowCount > 0) {
      advanced++;
      const itemsRes = await db.query<{
        id: string;
        dishId: string;
        dishNameSnapshot: string;
        quantity: number;
        unitPrice: number;
      }>(`SELECT * FROM "OrderItem" WHERE "orderId" = $1`, [row.id]);

      const dto: OrderDTO = {
        id: row.id,
        userId: row.userId,
        restaurantId: row.restaurantId,
        restaurantName: row.restaurantName,
        status: nextStatus,
        deliveryAddress: row.deliveryAddress,
        deliveryInstructions: row.deliveryInstructions,
        subtotal: Number(row.subtotal),
        deliveryFee: Number(row.deliveryFee),
        total: Number(row.total),
        estimatedDeliveryMinutes: Math.max(
          nextStatus === 'DELIVERED' ? 0 : 5,
          Number(row.estimatedDeliveryMinutes) - idx * 5
        ),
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
        updatedAt:
          upd.rows[0].updatedAt instanceof Date
            ? upd.rows[0].updatedAt.toISOString()
            : String(upd.rows[0].updatedAt),
        canCancel: nextStatus === 'PLACED' || nextStatus === 'ACCEPTED' || nextStatus === 'PREPARING',
        progressPercent: orderProgressPercent(nextStatus),
      };
      emitOrderEvent(row.userId, dto);
    }
  }
  return advanced;
}

export function startOrderSimulator(intervalMs = env.ORDER_SIMULATOR_INTERVAL_MS): void {
  if (timer) return;
  timer = setInterval(() => {
    advanceActiveOrdersOnce().catch((err) => {
      console.error('[order-simulator] tick error:', err);
    });
  }, intervalMs);
  timer.unref();
}

export function stopOrderSimulator(): void {
  if (timer) {
    clearInterval(timer);
    timer = null;
  }
}
