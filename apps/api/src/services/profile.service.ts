import { normalizeAllergens, type Diet, type UserProfile } from '@twiggy/shared';
import { getDb } from '../db/client.js';
import { AppError } from '../utils/errors.js';
import { mapUserRowToProfile, type UserRow } from './auth.service.js';

export async function getUserProfile(userId: string): Promise<UserProfile> {
  const db = await getDb();
  const res = await db.query<UserRow>(`SELECT * FROM "User" WHERE "id" = $1`, [userId]);
  if (!res.rows[0]) {
    throw AppError.notFound('User profile not found.');
  }
  return mapUserRowToProfile(res.rows[0]);
}

export async function updateUserProfile(
  userId: string,
  updates: {
    name?: string;
    address?: string;
    city?: string;
    lat?: number | null;
    lng?: number | null;
    diet?: Diet;
    allergens?: string[];
    defaultBudget?: number;
  }
): Promise<UserProfile> {
  const db = await getDb();
  const currentRes = await db.query<UserRow>(`SELECT * FROM "User" WHERE "id" = $1`, [userId]);
  const current = currentRes.rows[0];
  if (!current) {
    throw AppError.notFound('User profile not found.');
  }

  const name = updates.name?.trim() ?? current.name;
  const address = updates.address?.trim() ?? current.address;
  const city = updates.city ?? current.city;
  const lat = updates.lat !== undefined ? updates.lat : current.lat;
  const lng = updates.lng !== undefined ? updates.lng : current.lng;
  const diet = updates.diet ?? current.diet;
  const allergens =
    updates.allergens !== undefined
      ? normalizeAllergens(updates.allergens)
      : current.allergens;
  const defaultBudget = updates.defaultBudget ?? current.defaultBudget;

  const updated = await db.query<UserRow>(
    `UPDATE "User"
     SET "name" = $1, "address" = $2, "city" = $3, "lat" = $4, "lng" = $5,
         "diet" = $6, "allergens" = $7::text[], "defaultBudget" = $8, "updatedAt" = NOW()
     WHERE "id" = $9
     RETURNING *`,
    [name, address, city, lat, lng, diet, allergens, defaultBudget, userId]
  );

  return mapUserRowToProfile(updated.rows[0]);
}
