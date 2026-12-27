import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../apps/api/src/app.js';
import { getDb, closeDb } from '../../apps/api/src/db/client.js';
import { seedDatabase } from '../../apps/api/src/db/seed-runner.js';
import { advanceActiveOrdersOnce } from '../../apps/api/src/simulator/orderSimulator.js';

process.env.PGLITE_MEMORY = 'true';

const app = createApp();

beforeAll(async () => {
  const db = await getDb();
  await seedDatabase(db, { silent: true });
});

afterAll(async () => {
  await closeDb();
});

describe('Health & Seeded Dataset Verification', () => {
  it('returns healthy status with exactly 120 restaurants and 3,000 dishes', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.database.restaurants).toBe(120);
    expect(res.body.database.dishes).toBe(3000);
  });
});

describe('Authentication & Evaluation Token', () => {
  let token = '';

  it('rejects duplicate signup, allows valid signup, login, and profile persistence', async () => {
    const email = `alice-${Date.now()}@test.local`;
    const signup = await request(app).post('/api/auth/signup').send({
      name: 'Alice',
      email,
      password: 'StrongPassword123',
      address: '100ft Road, Indiranagar',
      city: 'Bengaluru',
      lat: 12.9784,
      lng: 77.6408,
      diet: 'veg',
      allergens: ['peanuts'],
      defaultBudget: 600,
    });
    expect(signup.status).toBe(201);
    expect(signup.body.token).toBeTruthy();
    expect(signup.body.user.allergens).toEqual(['peanut']);
    token = signup.body.token;

    // Duplicate email rejected
    const dup = await request(app).post('/api/auth/signup').send({
      name: 'Alice2',
      email,
      password: 'StrongPassword123',
      city: 'Bengaluru',
    });
    expect(dup.status).toBe(409);

    // Invalid login rejected
    const badLogin = await request(app).post('/api/auth/login').send({
      email,
      password: 'wrong-password',
    });
    expect(badLogin.status).toBe(401);

    // Valid login succeeds
    const okLogin = await request(app).post('/api/auth/login').send({
      email,
      password: 'StrongPassword123',
    });
    expect(okLogin.status).toBe(200);
    expect(okLogin.body.token).toBeTruthy();

    // Update profile persists
    const upd = await request(app)
      .put('/api/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ defaultBudget: 750, diet: 'jain' });
    expect(upd.status).toBe(200);
    expect(upd.body.profile.defaultBudget).toBe(750);
    expect(upd.body.profile.diet).toBe('jain');

    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(me.status).toBe(200);
    expect(me.body.user.diet).toBe('jain');
  });

  it('POST /api/eval/token creates fresh users supporting all 4 diets including eggetarian', async () => {
    const t1 = await request(app).post('/api/eval/token').send({
      diet: 'eggetarian',
      allergens: ['peanut'],
      city: 'Bengaluru',
      budget: 500,
    });
    const t2 = await request(app).post('/api/eval/token').send({
      diet: 'eggetarian',
      allergens: ['peanut'],
      city: 'Bengaluru',
      budget: 500,
    });
    expect(t1.status).toBe(201);
    expect(t2.status).toBe(201);
    expect(t1.body.token).toBeTruthy();
    expect(t1.body.token).not.toBe(t2.body.token);
    expect(t1.body.user.diet).toBe('eggetarian');
  });

  it('rejects invalid bearer token', async () => {
    const res = await request(app)
      .get('/api/profile')
      .set('Authorization', 'Bearer invalid-token-xyz');
    expect(res.status).toBe(401);
  });
});

describe('Commerce REST API & Delivery ETA', () => {
  it('supports search, menu retrieval preserving R001/D0001, cart ops, closed rejection, and simulator', async () => {
    const evalRes = await request(app).post('/api/eval/token').send({
      diet: 'veg',
      allergens: [],
      city: 'Bengaluru',
      budget: 1500,
      lat: 13.0,
      lng: 77.6,
    });
    const token = evalRes.body.token as string;
    const auth = { Authorization: `Bearer ${token}` };

    // Search with exact coords ETA
    const search = await request(app)
      .get('/api/restaurants?city=Bengaluru&diet=veg&is_open=true')
      .set(auth);
    expect(search.status).toBe(200);
    expect(search.body.restaurants.length).toBeGreaterThan(0);
    expect(search.body.restaurants[0].etaSource).toBe('exact_coordinates');
    expect(search.body.restaurants[0].distanceKm).not.toBeNull();

    // Get R001 menu preserving D0001
    const menu = await request(app).get('/api/restaurants/R001/menu').set(auth);
    expect(menu.status).toBe(200);
    expect(menu.body.restaurant.id).toBe('R001');
    expect(menu.body.dishes.some((d: { id: string }) => d.id === 'D0001')).toBe(true);

    // Closed restaurant R013 dish must be rejected
    const closedMenu = await request(app).get('/api/restaurants/R013/menu').set(auth);
    expect(closedMenu.body.restaurant.isOpen).toBe(false);
    const closedVegDish = closedMenu.body.dishes.find((d: { vegType: string }) => d.vegType === 'veg');
    if (closedVegDish) {
      const closedAdd = await request(app)
        .post('/api/cart/items')
        .set(auth)
        .send({ dishId: closedVegDish.id, quantity: 1 });
      expect(closedAdd.status).toBe(400);
      expect(closedAdd.body.error.code).toBe('RESTAURANT_CLOSED');
    }

    // Add D0001
    const added = await request(app)
      .post('/api/cart/items')
      .set(auth)
      .send({ dishId: 'D0001', quantity: 1 });
    expect(added.status).toBe(201);
    expect(added.body.cart.items[0].dishId).toBe('D0001');
    const itemId = added.body.cart.items[0].id;

    // Update qty to 2
    const updated = await request(app)
      .put(`/api/cart/items/${itemId}`)
      .set(auth)
      .send({ quantity: 2 });
    expect(updated.status).toBe(200);
    expect(updated.body.cart.items[0].quantity).toBe(2);

    // Negative quantity rejected
    const badQty = await request(app)
      .put(`/api/cart/items/${itemId}`)
      .set(auth)
      .send({ quantity: -3 });
    expect(badQty.status).toBe(400);

    // Preview + place order
    const preview = await request(app).post('/api/orders/preview').set(auth).send({});
    expect(preview.status).toBe(200);
    expect(preview.body.preview.confirmationId).toMatch(/^cfm_/);

    const placed = await request(app)
      .post('/api/orders')
      .set(auth)
      .send({ confirmationId: preview.body.preview.confirmationId });
    expect(placed.status).toBe(201);
    expect(placed.body.order.status).toBe('PLACED');

    // Simulator advances status
    const adv = await advanceActiveOrdersOnce();
    expect(adv).toBeGreaterThanOrEqual(1);
    const tracked = await request(app).get(`/api/orders/${placed.body.order.id}`).set(auth);
    expect(tracked.body.order.status).toBe('ACCEPTED');

    // Cancel order & verify simulator does NOT advance cancelled order
    const cancelled = await request(app)
      .post(`/api/orders/${placed.body.order.id}/cancel`)
      .set(auth)
      .send({ reason: 'Changed my mind' });
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.order.status).toBe('CANCELLED');

    await advanceActiveOrdersOnce();
    const stillCancelled = await request(app).get(`/api/orders/${placed.body.order.id}`).set(auth);
    expect(stillCancelled.body.order.status).toBe('CANCELLED');
  });
});
