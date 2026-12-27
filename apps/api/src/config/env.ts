import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DEFAULT_DELIVERY_SPEED_KMPH,
  DEFAULT_MIN_TRAVEL_MINUTES,
} from '@twiggy/shared';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// Load root .env if present
dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });
dotenv.config();

const isProd = process.env.NODE_ENV === 'production';

function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  if (secret && secret.length >= 16) return secret;
  if (isProd) {
    throw new Error('JWT_SECRET environment variable must be set (min 16 chars) in production.');
  }
  return 'twiggy-genie-dev-jwt-secret-change-in-production-2026';
}

export const env = {
  NODE_ENV: process.env.NODE_ENV ?? 'development',
  IS_PROD: isProd,
  PORT: Number(process.env.PORT ?? 4000),
  DATABASE_URL: process.env.DATABASE_URL?.trim() || '',
  PGLITE_DATA_DIR: process.env.PGLITE_DATA_DIR?.trim() || path.resolve(__dirname, '../../../../data/pglite'),
  PGLITE_MEMORY: process.env.PGLITE_MEMORY === 'true',
  JWT_SECRET: getJwtSecret(),
  JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN?.trim() || '7d',
  LLM_PROVIDER: (process.env.LLM_PROVIDER?.trim() || 'gemini').toLowerCase(),
  LLM_MODEL: process.env.LLM_MODEL?.trim() || 'gemini-3.5-flash-lite',
  GEMINI_API_KEY: process.env.GEMINI_API_KEY?.trim() || '',
  OPENAI_API_KEY: process.env.OPENAI_API_KEY?.trim() || '',
  OPENAI_BASE_URL: process.env.OPENAI_BASE_URL?.trim() || 'https://api.openai.com/v1',
  FRONTEND_URL: process.env.FRONTEND_URL?.trim() || 'http://localhost:5173',
  BACKEND_URL: process.env.BACKEND_URL?.trim() || `http://localhost:${process.env.PORT ?? 4000}`,
  MCP_SERVER_URL: process.env.MCP_SERVER_URL?.trim() || `http://localhost:${process.env.PORT ?? 4000}/mcp`,
  DELIVERY_SPEED_KMPH: Number(process.env.DELIVERY_SPEED_KMPH ?? DEFAULT_DELIVERY_SPEED_KMPH),
  DELIVERY_MIN_TRAVEL_MINUTES: Number(process.env.DELIVERY_MIN_TRAVEL_MINUTES ?? DEFAULT_MIN_TRAVEL_MINUTES),
  ORDER_SIMULATOR_INTERVAL_MS: Number(process.env.ORDER_SIMULATOR_INTERVAL_MS ?? 15000),
  DATASET_DIR: process.env.DATASET_DIR?.trim() || path.resolve(__dirname, '../../../../dataset'),
};
