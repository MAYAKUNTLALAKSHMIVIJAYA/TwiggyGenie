import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import {
  ERROR_CODES,
  normalizeAllergens,
  type Diet,
  type UserProfile,
} from '@twiggy/shared';
import { env } from '../config/env.js';
import { getDb, newId } from '../db/client.js';
import { AppError } from '../utils/errors.js';

export interface UserRow {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  address: string;
  city: string;
  lat: number | null;
  lng: number | null;
  diet: string;
  allergens: string[];
  defaultBudget: number;
  createdAt: string | Date;
  updatedAt: string | Date;
}

export function mapUserRowToProfile(row: UserRow): UserProfile {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    address: row.address,
    city: row.city,
    lat: row.lat === null || row.lat === undefined ? null : Number(row.lat),
    lng: row.lng === null || row.lng === undefined ? null : Number(row.lng),
    diet: row.diet as Diet,
    allergens: Array.isArray(row.allergens) ? row.allergens : [],
    defaultBudget: Number(row.defaultBudget),
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
  };
}

export function signToken(user: { id: string; email: string }): string {
  return jwt.sign(
    { sub: user.id, email: user.email, jti: crypto.randomBytes(8).toString('hex') },
    env.JWT_SECRET,
    { expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'] }
  );
}

export async function verifyBearerToken(token: string): Promise<UserProfile> {
  if (!token || typeof token !== 'string') {
    throw AppError.unauthorized('Missing bearer token');
  }
  let payload: jwt.JwtPayload;
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET);
    if (typeof decoded === 'string' || !decoded.sub) {
      throw new Error('Invalid token payload');
    }
    payload = decoded;
  } catch {
    throw AppError.unauthorized('Invalid or expired bearer token');
  }

  const db = await getDb();
  const res = await db.query<UserRow>(
    `SELECT * FROM "User" WHERE "id" = $1`,
    [payload.sub]
  );
  const row = res.rows[0];
  if (!row) {
    throw AppError.unauthorized('User associated with token no longer exists');
  }
  return mapUserRowToProfile(row);
}

export async function signupUser(input: {
  name: string;
  email: string;
  password: string;
  address: string;
  city: string;
  lat?: number | null;
  lng?: number | null;
  diet: Diet;
  allergens: string[];
  defaultBudget: number;
}): Promise<{ token: string; user: UserProfile }> {
  const db = await getDb();
  const email = input.email.trim().toLowerCase();

  const existing = await db.query<{ id: string }>(
    `SELECT "id" FROM "User" WHERE "email" = $1`,
    [email]
  );
  if (existing.rows.length > 0) {
    throw AppError.conflict(ERROR_CODES.EMAIL_EXISTS, 'An account with this email already exists.');
  }

  const id = newId('usr');
  const passwordHash = await bcrypt.hash(input.password, 10);
  const allergens = normalizeAllergens(input.allergens);

  const inserted = await db.query<UserRow>(
    `INSERT INTO "User" ("id","name","email","passwordHash","address","city","lat","lng","diet","allergens","defaultBudget")
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::text[],$11)
     RETURNING *`,
    [
      id,
      input.name.trim(),
      email,
      passwordHash,
      input.address.trim(),
      input.city,
      input.lat ?? null,
      input.lng ?? null,
      input.diet,
      allergens,
      input.defaultBudget,
    ]
  );

  const user = mapUserRowToProfile(inserted.rows[0]);
  const token = signToken({ id: user.id, email: user.email });
  return { token, user };
}

export async function loginUser(input: {
  email: string;
  password: string;
}): Promise<{ token: string; user: UserProfile }> {
  const db = await getDb();
  const email = input.email.trim().toLowerCase();

  const res = await db.query<UserRow>(
    `SELECT * FROM "User" WHERE "email" = $1`,
    [email]
  );
  const row = res.rows[0];
  if (!row) {
    throw AppError.unauthorized('Invalid email or password.');
  }

  const ok = await bcrypt.compare(input.password, row.passwordHash);
  if (!ok) {
    throw AppError.unauthorized('Invalid email or password.');
  }

  const user = mapUserRowToProfile(row);
  const token = signToken({ id: user.id, email: user.email });
  return { token, user };
}

export async function createEvalUserAndToken(input: {
  diet: Diet;
  allergens: string[];
  city: string;
  budget: number;
  name?: string;
  address?: string;
  lat?: number | null;
  lng?: number | null;
}): Promise<{ token: string; user: UserProfile }> {
  const db = await getDb();
  const id = newId('eval');
  const uniqueSuffix = crypto.randomBytes(6).toString('hex');
  const email = `eval-${uniqueSuffix}@twiggy.local`;
  const randomPassword = crypto.randomBytes(24).toString('hex');
  const passwordHash = await bcrypt.hash(randomPassword, 8);
  const allergens = normalizeAllergens(input.allergens);
  const address = input.address?.trim() || `${input.city} Central Delivery Point`;
  const name = input.name?.trim() || `Eval User (${input.diet}, ${input.city})`;

  const inserted = await db.query<UserRow>(
    `INSERT INTO "User" ("id","name","email","passwordHash","address","city","lat","lng","diet","allergens","defaultBudget")
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::text[],$11)
     RETURNING *`,
    [
      id,
      name,
      email,
      passwordHash,
      address,
      input.city,
      input.lat ?? null,
      input.lng ?? null,
      input.diet,
      allergens,
      input.budget,
    ]
  );

  const user = mapUserRowToProfile(inserted.rows[0]);
  const token = signToken({ id: user.id, email: user.email });
  return { token, user };
}
