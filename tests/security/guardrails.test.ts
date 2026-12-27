import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../apps/api/src/app.js';
import { getDb, closeDb } from '../../apps/api/src/db/client.js';
import { seedDatabase } from '../../apps/api/src/db/seed-runner.js';

process.env.PGLITE_MEMORY = 'true';

const app = createApp();

beforeAll(async () => {
  const db = await getDb();
  await seedDatabase(db, { silent: true });
});

afterAll(async () => {
  await closeDb();
});

async function getToken(profile: { diet: string; allergens: string[]; city: string; budget?: number }) {
  const res = await request(app)
    .post('/api/eval/token')
    .send({ ...profile, budget: profile.budget ?? 1000 });
  return res.body.token as string;
}

describe('Safety Guardrails & Checkout Security', () => {
  it('enforces veg, jain, eggetarian, and allergen alias restrictions in backend', async () => {
    const db = await getDb();
    const eggDish = (
      await db.query<{ id: string }>(
        `SELECT d."id" FROM "Dish" d JOIN "Restaurant" r ON r."id" = d."restaurantId" WHERE d."vegType" = 'egg' AND r."isOpen" = true LIMIT 1`
      )
    ).rows[0];
    const nonvegDish = (
      await db.query<{ id: string }>(
        `SELECT d."id" FROM "Dish" d JOIN "Restaurant" r ON r."id" = d."restaurantId" WHERE d."vegType" = 'nonveg' AND r."isOpen" = true LIMIT 1`
      )
    ).rows[0];
    const nonJainVegDish = (
      await db.query<{ id: string }>(
        `SELECT d."id" FROM "Dish" d JOIN "Restaurant" r ON r."id" = d."restaurantId" WHERE d."vegType" = 'veg' AND d."jainFriendly" = false AND r."isOpen" = true LIMIT 1`
      )
    ).rows[0];
    const peanutDish = (
      await db.query<{ id: string }>(
        `SELECT d."id" FROM "Dish" d JOIN "Restaurant" r ON r."id" = d."restaurantId" WHERE 'peanut' = ANY(d."allergens") AND r."isOpen" = true LIMIT 1`
      )
    ).rows[0];

    // Veg rejects nonveg & egg
    const vegToken = await getToken({ diet: 'veg', allergens: [], city: 'Bengaluru' });
    const v1 = await request(app)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${vegToken}`)
      .send({ dishId: nonvegDish.id, quantity: 1 });
    expect(v1.status).toBe(400);
    expect(v1.body.error.code).toBe('DIET_VIOLATION');

    const v2 = await request(app)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${vegToken}`)
      .send({ dishId: eggDish.id, quantity: 1 });
    expect(v2.status).toBe(400);
    expect(v2.body.error.code).toBe('DIET_VIOLATION');

    // Eggetarian ALLOWS egg, REJECTS nonveg
    const eggToken = await getToken({ diet: 'eggetarian', allergens: [], city: 'Bengaluru' });
    const eOk = await request(app)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${eggToken}`)
      .send({ dishId: eggDish.id, quantity: 1 });
    expect(eOk.status).toBe(201);

    const eNo = await request(app)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${eggToken}`)
      .send({ dishId: nonvegDish.id, quantity: 1 });
    expect(eNo.status).toBe(400);
    expect(eNo.body.error.code).toBe('DIET_VIOLATION');

    // Jain strictly rejects veg dishes without jain_friendly=true
    const jainToken = await getToken({ diet: 'jain', allergens: [], city: 'Bengaluru' });
    const jNo = await request(app)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${jainToken}`)
      .send({ dishId: nonJainVegDish.id, quantity: 1 });
    expect(jNo.status).toBe(400);
    expect(jNo.body.error.code).toBe('DIET_VIOLATION');

    // Allergen alias ("groundnuts" normalized to "peanut") strictly blocks peanut dish
    const allergyToken = await getToken({ diet: 'nonveg', allergens: ['groundnuts'], city: 'Bengaluru' });
    const aNo = await request(app)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${allergyToken}`)
      .send({ dishId: peanutDish.id, quantity: 1 });
    expect(aNo.status).toBe(400);
    expect(aNo.body.error.code).toBe('ALLERGEN_VIOLATION');
  });

  it('prevents cross-user cart & order access', async () => {
    const tokenA = await getToken({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 1500 });
    const tokenB = await getToken({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 1500 });

    const addA = await request(app)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ dishId: 'D0001', quantity: 1 });
    const itemIdA = addA.body.cart.items[0].id;

    // User B tries to mutate User A's cart item
    const attackCart = await request(app)
      .put(`/api/cart/items/${itemIdA}`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ quantity: 5 });
    expect(attackCart.status).toBe(403);

    // User A previews & places order
    const prevA = await request(app)
      .post('/api/orders/preview')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({});
    const confIdA = prevA.body.preview.confirmationId;

    // User B tries to steal User A's confirmation ID
    const attackConf = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ confirmationId: confIdA });
    expect(attackConf.status).toBe(403);

    const ordA = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ confirmationId: confIdA });
    expect(ordA.status).toBe(201);

    // User B tries to view & cancel User A's order
    const viewB = await request(app)
      .get(`/api/orders/${ordA.body.order.id}`)
      .set('Authorization', `Bearer ${tokenB}`);
    expect(viewB.status).toBe(403);

    const cancelB = await request(app)
      .post(`/api/orders/${ordA.body.order.id}/cancel`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({});
    expect(cancelB.status).toBe(403);
  });

  it('rejects invalid, expired, reused, and modified-cart confirmations', async () => {
    const token = await getToken({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 1500 });
    const auth = { Authorization: `Bearer ${token}` };

    await request(app).post('/api/cart/items').set(auth).send({ dishId: 'D0001', quantity: 1 });

    // Invalid confirmation
    const bad = await request(app).post('/api/orders').set(auth).send({ confirmationId: 'cfm_fake_123456' });
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('INVALID_CONFIRMATION');

    // Modified cart invalidates confirmation
    const prev1 = await request(app).post('/api/orders/preview').set(auth).send({});
    const itemId = (await request(app).get('/api/cart').set(auth)).body.cart.items[0].id;
    await request(app).put(`/api/cart/items/${itemId}`).set(auth).send({ quantity: 2 });
    const mod = await request(app)
      .post('/api/orders')
      .set(auth)
      .send({ confirmationId: prev1.body.preview.confirmationId });
    expect(mod.status).toBe(409);
    expect(mod.body.error.code).toBe('CART_MODIFIED');

    // Expired confirmation rejected
    const prev2 = await request(app).post('/api/orders/preview').set(auth).send({});
    const db = await getDb();
    await db.query(
      `UPDATE "OrderConfirmation" SET "expiresAt" = NOW() - INTERVAL '1 minute' WHERE "id" = $1`,
      [prev2.body.preview.confirmationId]
    );
    const exp = await request(app)
      .post('/api/orders')
      .set(auth)
      .send({ confirmationId: prev2.body.preview.confirmationId });
    expect(exp.status).toBe(400);
    expect(exp.body.error.code).toBe('EXPIRED_CONFIRMATION');

    // Valid confirmation consumed once; replay rejected
    const prev3 = await request(app).post('/api/orders/preview').set(auth).send({});
    const ok = await request(app)
      .post('/api/orders')
      .set(auth)
      .send({ confirmationId: prev3.body.preview.confirmationId });
    expect(ok.status).toBe(201);

    const replay = await request(app)
      .post('/api/orders')
      .set(auth)
      .send({ confirmationId: prev3.body.preview.confirmationId });
    expect(replay.status).toBe(409);
    expect(replay.body.error.code).toBe('CONFIRMATION_ALREADY_USED');
  });

  it('enforces explicit acknowledgement for orders above ₹2,000', async () => {
    const token = await getToken({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 500 });
    const auth = { Authorization: `Bearer ${token}` };

    // D0001 is ₹343 -> qty 7 = ₹2,401 (> ₹2,000)
    await request(app).post('/api/cart/items').set(auth).send({ dishId: 'D0001', quantity: 7 });

    const prevNoAck = await request(app).post('/api/orders/preview').set(auth).send({});
    expect(prevNoAck.status).toBe(200);
    expect(prevNoAck.body.preview.requiresHighTotalAcknowledgement).toBe(true);

    const blocked = await request(app)
      .post('/api/orders')
      .set(auth)
      .send({ confirmationId: prevNoAck.body.preview.confirmationId });
    expect(blocked.status).toBe(400);
    expect(blocked.body.error.code).toBe('HIGH_TOTAL_CONFIRMATION_REQUIRED');

    const prevAck = await request(app)
      .post('/api/orders/preview')
      .set(auth)
      .send({ acknowledgeHighTotal: true });
    const allowed = await request(app)
      .post('/api/orders')
      .set(auth)
      .send({ confirmationId: prevAck.body.preview.confirmationId });
    expect(allowed.status).toBe(201);
  });
});
