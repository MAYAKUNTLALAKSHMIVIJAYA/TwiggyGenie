import { Router } from 'express';
import { getDb } from '../db/client.js';
import { env } from '../config/env.js';

export const healthRouter = Router();

healthRouter.get('/health', async (_req, res) => {
  try {
    const db = await getDb();
    const restCount = await db.query<{ count: number }>('SELECT COUNT(*)::int AS count FROM "Restaurant"');
    const dishCount = await db.query<{ count: number }>('SELECT COUNT(*)::int AS count FROM "Dish"');
    res.json({
      status: 'ok',
      service: 'twiggy-genie-api',
      database: {
        mode: db.mode,
        restaurants: Number(restCount.rows[0]?.count ?? 0),
        dishes: Number(dishCount.rows[0]?.count ?? 0),
      },
      llm: {
        provider: env.LLM_PROVIDER,
        configured: Boolean(
          (env.LLM_PROVIDER === 'gemini' && env.GEMINI_API_KEY) ||
            (env.LLM_PROVIDER === 'openai' && env.OPENAI_API_KEY)
        ),
      },
      mcpEndpoint: '/mcp',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    res.status(503).json({
      status: 'error',
      error: err instanceof Error ? err.message : 'Database health check failed',
    });
  }
});
