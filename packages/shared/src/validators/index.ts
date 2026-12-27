import { z } from 'zod';
import { CITIES, DIETS } from '../constants/index.js';
import { normalizeAllergens, normalizeCity, normalizeDiet } from '../utils/index.js';

export const citySchema = z
  .string()
  .min(2)
  .max(60)
  .transform((val, ctx) => {
    const normalized = normalizeCity(val);
    if (!normalized) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Unsupported city "${val}". Supported cities: ${CITIES.join(', ')}`,
      });
      return z.NEVER;
    }
    return normalized;
  });

export const dietSchema = z
  .string()
  .min(2)
  .max(30)
  .transform((val, ctx) => {
    const normalized = normalizeDiet(val);
    if (!normalized) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Unsupported diet "${val}". Supported diets: ${DIETS.join(', ')}`,
      });
      return z.NEVER;
    }
    return normalized;
  });

export const allergensSchema = z
  .array(z.string().min(1).max(40))
  .default([])
  .transform((arr) => normalizeAllergens(arr));

// Auth schemas
export const signupSchema = z.object({
  name: z.string().min(2).max(100),
  email: z.string().email().max(180).transform((e) => e.trim().toLowerCase()),
  password: z.string().min(8).max(128),
  address: z.string().min(5).max(300).default('MG Road, City Center'),
  city: citySchema.default('Bengaluru'),
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
  diet: dietSchema.default('veg'),
  allergens: allergensSchema,
  defaultBudget: z.number().int().min(50).max(50000).default(500),
});

export const loginSchema = z.object({
  email: z.string().email().max(180).transform((e) => e.trim().toLowerCase()),
  password: z.string().min(1).max(128),
});

export const evalTokenSchema = z.object({
  diet: dietSchema.default('veg'),
  allergens: allergensSchema,
  city: citySchema.default('Bengaluru'),
  budget: z.number().int().min(50).max(50000).default(500),
  name: z.string().min(1).max(100).optional(),
  address: z.string().min(3).max(300).optional(),
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
});

export const updateProfileSchema = z.object({
  name: z.string().min(2).max(100).optional(),
  address: z.string().min(5).max(300).optional(),
  city: citySchema.optional(),
  lat: z.number().min(-90).max(90).nullable().optional(),
  lng: z.number().min(-180).max(180).nullable().optional(),
  diet: dietSchema.optional(),
  allergens: z
    .array(z.string().min(1).max(40))
    .transform((arr) => normalizeAllergens(arr))
    .optional(),
  defaultBudget: z.number().int().min(50).max(50000).optional(),
});

// Cart schemas
export const addCartItemSchema = z.object({
  dishId: z.string().min(1).max(40).optional(),
  dish_id: z.string().min(1).max(40).optional(),
  quantity: z.number().int().min(1).max(50).default(1),
  replaceCart: z.boolean().optional(),
}).refine((v) => Boolean(v.dishId || v.dish_id), {
  message: 'dishId is required',
});

export const updateCartItemSchema = z.object({
  quantity: z.number().int().min(1).max(50),
});

// Order schemas
export const previewOrderSchema = z.object({
  deliveryInstructions: z.string().max(400).optional(),
  delivery_instructions: z.string().max(400).optional(),
  acknowledgeHighTotal: z.boolean().optional(),
  acknowledge_high_total: z.boolean().optional(),
});

export const placeOrderSchema = z.object({
  confirmationId: z.string().min(5).max(128).optional(),
  confirmation_id: z.string().min(5).max(128).optional(),
}).refine((v) => Boolean(v.confirmationId || v.confirmation_id), {
  message: 'confirmationId is required',
});

export const cancelOrderSchema = z.object({
  reason: z.string().max(300).optional(),
});

// Chat schema
export const chatRequestSchema = z.object({
  conversationId: z.string().min(1).max(100).optional(),
  message: z.string().min(1).max(2000),
  acknowledgeHighTotal: z.boolean().optional(),
});

// Exact 8 MCP Tool Zod Schemas
export const mcpSearchRestaurantsInputSchema = z.object({
  city: z.string().optional(),
  cuisine: z.string().optional(),
  diet: z.string().optional(),
  max_price: z.number().positive().max(50000).optional(),
  min_rating: z.number().min(0).max(5).optional(),
  max_eta_minutes: z.number().int().positive().max(180).optional(),
  query: z.string().max(200).optional(),
});

export const mcpGetMenuInputSchema = z.object({
  restaurant_id: z.string().min(1).max(40),
});

export const mcpAddToCartInputSchema = z.object({
  dish_id: z.string().min(1).max(40),
  quantity: z.number().int().min(1).max(50).default(1),
  replace_cart: z.boolean().optional(),
});

export const mcpViewCartInputSchema = z.object({});

export const mcpPreviewOrderInputSchema = z.object({
  delivery_instructions: z.string().max(400).optional(),
  acknowledge_high_total: z.boolean().optional(),
});

export const mcpPlaceOrderInputSchema = z.object({
  confirmation_id: z.string().min(5).max(128),
});

export const mcpTrackOrderInputSchema = z.object({
  order_id: z.string().min(1).max(100),
});

export const mcpCancelOrderInputSchema = z.object({
  order_id: z.string().min(1).max(100),
  reason: z.string().max(300).optional(),
});
