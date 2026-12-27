import fs from 'node:fs';
import path from 'node:path';
import { normalizeAllergens } from '@twiggy/shared';
import { env } from '../config/env.js';
import type { DatabaseClient } from './client.js';

interface RawRestaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
}

interface RawDish {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: string;
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  rating: number;
}

export async function seedDatabase(
  db: DatabaseClient,
  options: { datasetDir?: string; forceReset?: boolean; silent?: boolean } = {}
): Promise<{ restaurants: number; dishes: number }> {
  const datasetDir = options.datasetDir ?? env.DATASET_DIR;
  const restaurantsPath = path.join(datasetDir, 'restaurants.json');
  const dishesPath = path.join(datasetDir, 'dishes.json');

  const restaurants = JSON.parse(fs.readFileSync(restaurantsPath, 'utf8')) as RawRestaurant[];
  const dishes = JSON.parse(fs.readFileSync(dishesPath, 'utf8')) as RawDish[];

  if (options.forceReset) {
    await db.transaction(async (tx) => {
      await tx.query('DELETE FROM "Message"');
      await tx.query('DELETE FROM "Conversation"');
      await tx.query('DELETE FROM "OrderConfirmation"');
      await tx.query('DELETE FROM "OrderItem"');
      await tx.query('DELETE FROM "Order"');
      await tx.query('DELETE FROM "CartItem"');
      await tx.query('DELETE FROM "Cart"');
      await tx.query('DELETE FROM "Dish"');
      await tx.query('DELETE FROM "Restaurant"');
    });
  }

  // Check if already seeded identically to keep boot fast & idempotent
  const existingR = await db.query<{ count: string | number }>('SELECT COUNT(*)::int AS count FROM "Restaurant"');
  const existingD = await db.query<{ count: string | number }>('SELECT COUNT(*)::int AS count FROM "Dish"');
  if (
    !options.forceReset &&
    Number(existingR.rows[0]?.count ?? 0) === restaurants.length &&
    Number(existingD.rows[0]?.count ?? 0) === dishes.length
  ) {
    return { restaurants: restaurants.length, dishes: dishes.length };
  }

  await db.transaction(async (tx) => {
    // Batch upsert restaurants in chunks of 40
    const restChunkSize = 40;
    for (let i = 0; i < restaurants.length; i += restChunkSize) {
      const chunk = restaurants.slice(i, i + restChunkSize);
      const values: unknown[] = [];
      const placeholders = chunk.map((r, idx) => {
        const b = idx * 11;
        values.push(
          r.id,
          r.name,
          r.city,
          r.cuisine,
          r.description,
          r.lat,
          r.lng,
          r.rating,
          r.open_hours,
          Boolean(r.is_open),
          r.price_band
        );
        return `($${b + 1},$${b + 2},$${b + 3},$${b + 4},$${b + 5},$${b + 6},$${b + 7},$${b + 8},$${b + 9},$${b + 10},$${b + 11})`;
      });
      await tx.query(
        `INSERT INTO "Restaurant" ("id","name","city","cuisine","description","latitude","longitude","rating","openHours","isOpen","priceBand")
         VALUES ${placeholders.join(',')}
         ON CONFLICT ("id") DO UPDATE SET
           "name" = EXCLUDED."name",
           "city" = EXCLUDED."city",
           "cuisine" = EXCLUDED."cuisine",
           "description" = EXCLUDED."description",
           "latitude" = EXCLUDED."latitude",
           "longitude" = EXCLUDED."longitude",
           "rating" = EXCLUDED."rating",
           "openHours" = EXCLUDED."openHours",
           "isOpen" = EXCLUDED."isOpen",
           "priceBand" = EXCLUDED."priceBand"`,
        values
      );
    }

    // Batch upsert dishes in chunks of 100
    const dishChunkSize = 100;
    for (let i = 0; i < dishes.length; i += dishChunkSize) {
      const chunk = dishes.slice(i, i + dishChunkSize);
      const values: unknown[] = [];
      const placeholders = chunk.map((d, idx) => {
        const b = idx * 10;
        const cleanAllergens = normalizeAllergens(Array.isArray(d.allergens) ? d.allergens : []);
        values.push(
          d.id,
          d.restaurant_id,
          d.name,
          d.veg_type,
          Boolean(d.jain_friendly),
          d.spice_level,
          cleanAllergens,
          d.price,
          d.prep_minutes,
          d.rating
        );
        return `($${b + 1},$${b + 2},$${b + 3},$${b + 4},$${b + 5},$${b + 6},$${b + 7}::text[],$${b + 8},$${b + 9},$${b + 10})`;
      });
      await tx.query(
        `INSERT INTO "Dish" ("id","restaurantId","name","vegType","jainFriendly","spiceLevel","allergens","price","prepMinutes","rating")
         VALUES ${placeholders.join(',')}
         ON CONFLICT ("id") DO UPDATE SET
           "restaurantId" = EXCLUDED."restaurantId",
           "name" = EXCLUDED."name",
           "vegType" = EXCLUDED."vegType",
           "jainFriendly" = EXCLUDED."jainFriendly",
           "spiceLevel" = EXCLUDED."spiceLevel",
           "allergens" = EXCLUDED."allergens",
           "price" = EXCLUDED."price",
           "prepMinutes" = EXCLUDED."prepMinutes",
           "rating" = EXCLUDED."rating"`,
        values
      );
    }
  });

  if (!options.silent) {
    console.log(`[seed] Seeded ${restaurants.length} restaurants and ${dishes.length} dishes (mode: ${db.mode}).`);
  }
  return { restaurants: restaurants.length, dishes: dishes.length };
}
