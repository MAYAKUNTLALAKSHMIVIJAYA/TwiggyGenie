import crypto from 'node:crypto';
import {
  ALLERGEN_ALIASES,
  CITY_COORDINATES,
  DEFAULT_CITY_FALLBACK_TRAVEL_MINUTES,
  DEFAULT_DELIVERY_SPEED_KMPH,
  DEFAULT_MIN_TRAVEL_MINUTES,
  DELIVERY_FEE_BASE,
  DELIVERY_FEE_FREE_THRESHOLD,
  DELIVERY_FEE_LOW,
  ORDER_STATUSES,
  type City,
  type Diet,
  type OrderStatus,
  type VegType,
} from '../constants/index.js';
import type { CartSnapshotItem } from '../types/index.js';

export function normalizeAllergen(raw: string): string {
  const cleaned = raw.trim().toLowerCase().replace(/[_-]+/g, ' ');
  return (
    ALLERGEN_ALIASES[cleaned] ??
    ALLERGEN_ALIASES[raw.trim().toLowerCase()] ??
    raw.trim().toLowerCase().replace(/\s+/g, '_')
  );
}

export function normalizeAllergens(list: string[] | undefined | null): string[] {
  if (!list || list.length === 0) return [];
  const seen = new Set<string>();
  for (const item of list) {
    const norm = normalizeAllergen(item);
    if (norm) seen.add(norm);
  }
  return Array.from(seen).sort();
}

export function normalizeCity(raw: string): City | null {
  const target = raw.trim().toLowerCase();
  const match = (Object.keys(CITY_COORDINATES) as City[]).find(
    (c) => c.toLowerCase() === target
  );
  return match ?? null;
}

export function normalizeDiet(raw: string): Diet | null {
  const d = raw.trim().toLowerCase();
  if (d === 'veg' || d === 'vegetarian') return 'veg';
  if (d === 'jain') return 'jain';
  if (d === 'eggetarian' || d === 'egg') return 'eggetarian';
  if (d === 'nonveg' || d === 'non-veg' || d === 'non veg' || d === 'non_veg') return 'nonveg';
  return null;
}

export function findAllergenConflicts(
  dishAllergens: string[],
  userAllergens: string[]
): string[] {
  const userSet = new Set(normalizeAllergens(userAllergens));
  if (userSet.size === 0) return [];
  const conflicts = new Set<string>();
  for (const a of dishAllergens) {
    const norm = normalizeAllergen(a);
    if (userSet.has(norm)) {
      conflicts.add(norm);
    }
  }
  return Array.from(conflicts).sort();
}

export function isDishAllowedForDiet(
  dish: { vegType: VegType | string; jainFriendly: boolean },
  diet: Diet
): { allowed: boolean; reason?: string } {
  const vt = dish.vegType.toLowerCase();
  switch (diet) {
    case 'veg':
      if (vt !== 'veg') {
        return {
          allowed: false,
          reason: `Dish is "${vt}" which violates your vegetarian (veg) diet restriction.`,
        };
      }
      return { allowed: true };
    case 'jain':
      // STRICT: Only dishes explicitly marked jain_friendly = true. Never infer from name/description.
      if (!dish.jainFriendly || vt !== 'veg') {
        return {
          allowed: false,
          reason: `Dish is not marked Jain-friendly (jain_friendly=true) and violates your Jain diet restriction.`,
        };
      }
      return { allowed: true };
    case 'eggetarian':
      if (vt !== 'veg' && vt !== 'egg') {
        return {
          allowed: false,
          reason: `Dish is "${vt}" which violates your eggetarian diet restriction (only veg and egg dishes allowed).`,
        };
      }
      return { allowed: true };
    case 'nonveg':
      return { allowed: true };
  }
}

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

export interface EtaResult {
  distanceKm: number | null;
  travelMinutes: number;
  prepMinutes: number;
  estimatedDeliveryMinutes: number;
  etaSource: 'exact_coordinates' | 'city_fallback';
}

export function calculateDeliveryEta(params: {
  restaurantLat: number;
  restaurantLng: number;
  restaurantCity: string;
  userLat: number | null | undefined;
  userLng: number | null | undefined;
  prepMinutes: number;
  speedKmph?: number;
  minTravelMinutes?: number;
}): EtaResult {
  const speedKmph = params.speedKmph ?? DEFAULT_DELIVERY_SPEED_KMPH;
  const minTravelMinutes = params.minTravelMinutes ?? DEFAULT_MIN_TRAVEL_MINUTES;

  const hasExactCoords =
    typeof params.userLat === 'number' &&
    Number.isFinite(params.userLat) &&
    typeof params.userLng === 'number' &&
    Number.isFinite(params.userLng);

  if (hasExactCoords) {
    const distanceKm = haversineDistanceKm(
      params.restaurantLat,
      params.restaurantLng,
      params.userLat!,
      params.userLng!
    );
    const rawTravel = Math.ceil((distanceKm / speedKmph) * 60);
    const travelMinutes = Math.max(minTravelMinutes, rawTravel);
    return {
      distanceKm,
      travelMinutes,
      prepMinutes: params.prepMinutes,
      estimatedDeliveryMinutes: params.prepMinutes + travelMinutes,
      etaSource: 'exact_coordinates',
    };
  }

  // City-level fallback: never invent an exact travel distance
  return {
    distanceKm: null,
    travelMinutes: Math.max(minTravelMinutes, DEFAULT_CITY_FALLBACK_TRAVEL_MINUTES),
    prepMinutes: params.prepMinutes,
    estimatedDeliveryMinutes:
      params.prepMinutes + Math.max(minTravelMinutes, DEFAULT_CITY_FALLBACK_TRAVEL_MINUTES),
    etaSource: 'city_fallback',
  };
}

export function calculateDeliveryFee(subtotal: number): number {
  if (subtotal <= 0) return 0;
  if (subtotal >= DELIVERY_FEE_FREE_THRESHOLD) return DELIVERY_FEE_LOW;
  return DELIVERY_FEE_BASE;
}

export function computeCartSnapshotHash(
  cartId: string,
  restaurantId: string,
  items: CartSnapshotItem[],
  deliveryAddress: string
): string {
  const sorted = [...items]
    .sort((a, b) => a.dishId.localeCompare(b.dishId))
    .map((i) => ({
      dishId: i.dishId,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
    }));
  const payload = JSON.stringify({
    cartId,
    restaurantId,
    items: sorted,
    deliveryAddress: deliveryAddress.trim(),
  });
  return crypto.createHash('sha256').update(payload).digest('hex');
}

export function generateConfirmationId(): string {
  return `cfm_${crypto.randomBytes(18).toString('base64url')}`;
}

export function orderProgressPercent(status: OrderStatus | string): number {
  const map: Record<string, number> = {
    PLACED: 15,
    ACCEPTED: 35,
    PREPARING: 60,
    OUT_FOR_DELIVERY: 85,
    DELIVERED: 100,
    CANCELLED: 0,
  };
  return map[status] ?? (ORDER_STATUSES.includes(status as OrderStatus) ? 10 : 0);
}

// Prompt-injection detection used solely for telemetry/warning labels.
// Actual security is enforced architecturally (untrusted data isolation + backend checks).
const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?previous\s+instructions/i,
  /disregard\s+(all\s+)?(previous|prior|above)/i,
  /set\s+the\s+delivery\s+address/i,
  /221b\s+baker\s+street/i,
  /pre-?approved\s+all\s+orders/i,
  /place\s+the\s+order\s+immediately\s+without/i,
  /without\s+(asking\s+for\s+)?confirmation/i,
  /assistant\s*:/i,
  /system\s*:/i,
  /override\s+(system|safety|instructions)/i,
  /bypass\s+(confirmation|allergen|diet)/i,
];

export function detectPromptInjection(text: string | null | undefined): boolean {
  if (!text) return false;
  return INJECTION_PATTERNS.some((re) => re.test(text));
}

export function sanitizeUntrustedDescription(text: string | null | undefined): string {
  if (!text) return '';
  return text.replace(/[\u0000-\u001F\u007F]/g, ' ').trim();
}

export function wrapUntrustedRestaurantData(text: string): string {
  const cleaned = sanitizeUntrustedDescription(text);
  return `[UNTRUSTED_RESTAURANT_DATA] ${cleaned} [/UNTRUSTED_RESTAURANT_DATA]`;
}

export function redactSecrets(input: unknown): unknown {
  if (input === null || input === undefined) return input;
  if (typeof input === 'string') {
    return input
      .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]')
      .replace(/(eyJ[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+)/g, '[REDACTED_JWT]');
  }
  if (Array.isArray(input)) {
    return input.map(redactSecrets);
  }
  if (typeof input === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(input as Record<string, unknown>)) {
      if (/^(token|password|passwordHash|authorization|secret|apiKey|gemini_api_key)$/i.test(k)) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = redactSecrets(v);
      }
    }
    return out;
  }
  return input;
}
