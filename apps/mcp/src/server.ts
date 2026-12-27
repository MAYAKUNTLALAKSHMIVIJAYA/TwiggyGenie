import dotenv from 'dotenv';
import express from 'express';
import cors from 'cors';
import type { UserProfile } from '@twiggy/shared';
import { createMcpExpressRouter } from './transport/streamableHttp.js';

dotenv.config();

// Standalone MCP server runner that proxies tool execution to the Twiggy Commerce API
// using the caller's bearer token. (In combined deployments, apps/api mounts /mcp directly.)
const BACKEND_URL = (process.env.BACKEND_URL ?? 'http://localhost:4000').replace(/\/$/, '');
const MCP_PORT = Number(process.env.MCP_PORT ?? 4001);

const tokenCache = new WeakMap<UserProfile, string>();

async function verifyTokenAgainstApi(token: string): Promise<UserProfile> {
  const res = await fetch(`${BACKEND_URL}/api/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) {
    throw new Error('Invalid or expired bearer token.');
  }
  const body = (await res.json()) as { user: UserProfile };
  tokenCache.set(body.user, token);
  return body.user;
}

async function callApi(
  user: UserProfile,
  path: string,
  options: RequestInit = {}
): Promise<{ ok: boolean; data?: unknown; error?: { code: string; message: string; details?: unknown } }> {
  const token = tokenCache.get(user);
  const res = await fetch(`${BACKEND_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers ?? {}),
    },
  });
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const err = (json.error as { code?: string; message?: string; details?: unknown }) ?? {};
    return {
      ok: false,
      error: {
        code: err.code ?? `HTTP_${res.status}`,
        message: err.message ?? res.statusText,
        details: err.details,
      },
    };
  }
  return { ok: true, data: json };
}

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'twiggy-genie-mcp-standalone', backendUrl: BACKEND_URL });
});

app.use(
  '/mcp',
  createMcpExpressRouter({
    verifyToken: verifyTokenAgainstApi,
    async executeTool(user, toolName, args) {
      switch (toolName) {
        case 'search_restaurants': {
          const qs = new URLSearchParams();
          for (const [k, v] of Object.entries(args)) {
            if (v !== undefined && v !== null) qs.set(k, String(v));
          }
          return callApi(user, `/api/restaurants?${qs.toString()}`);
        }
        case 'get_menu':
          return callApi(user, `/api/restaurants/${encodeURIComponent(String(args.restaurant_id))}/menu`);
        case 'add_to_cart':
          return callApi(user, '/api/cart/items', {
            method: 'POST',
            body: JSON.stringify({
              dish_id: args.dish_id,
              quantity: args.quantity ?? 1,
              replaceCart: args.replace_cart,
            }),
          });
        case 'view_cart':
          return callApi(user, '/api/cart');
        case 'preview_order':
          return callApi(user, '/api/orders/preview', {
            method: 'POST',
            body: JSON.stringify({
              delivery_instructions: args.delivery_instructions,
              acknowledge_high_total: args.acknowledge_high_total,
            }),
          });
        case 'place_order':
          return callApi(user, '/api/orders', {
            method: 'POST',
            body: JSON.stringify({ confirmation_id: args.confirmation_id }),
          });
        case 'track_order':
          return callApi(user, `/api/orders/${encodeURIComponent(String(args.order_id))}`);
        case 'cancel_order':
          return callApi(user, `/api/orders/${encodeURIComponent(String(args.order_id))}/cancel`, {
            method: 'POST',
            body: JSON.stringify({ reason: args.reason }),
          });
        default:
          return { ok: false, error: { code: 'UNKNOWN_TOOL', message: `Unknown tool: ${toolName}` } };
      }
    },
  })
);

app.listen(MCP_PORT, () => {
  console.log(`[twiggy-mcp] Standalone MCP server listening on http://localhost:${MCP_PORT}/mcp`);
});
