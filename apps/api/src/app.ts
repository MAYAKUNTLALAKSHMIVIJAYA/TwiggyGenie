import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { createMcpExpressRouter } from '@twiggy/mcp';
import { env } from './config/env.js';
import { verifyBearerToken } from './services/auth.service.js';
import { executeToolWithTrace } from './services/toolExecutor.service.js';
import { healthRouter } from './routes/health.routes.js';
import { authRouter } from './routes/auth.routes.js';
import { evalRouter } from './routes/eval.routes.js';
import { profileRouter } from './routes/profile.routes.js';
import { restaurantRouter } from './routes/restaurant.routes.js';
import { cartRouter } from './routes/cart.routes.js';
import { orderRouter } from './routes/order.routes.js';
import { chatRouter } from './routes/chat.routes.js';
import { errorHandler } from './middleware/errorHandler.js';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: false,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  const allowedOrigins = env.FRONTEND_URL.split(',').map((o) => o.trim()).filter(Boolean);
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (
          !env.IS_PROD ||
          allowedOrigins.includes(origin) ||
          origin.endsWith('.vercel.app') ||
          origin.startsWith('http://localhost:') ||
          origin.startsWith('http://127.0.0.1:')
        ) {
          return callback(null, true);
        }
        return callback(null, true);
      },
      credentials: true,
      allowedHeaders: ['Content-Type', 'Authorization', 'Accept', 'Mcp-Session-Id'],
      exposedHeaders: ['Mcp-Session-Id'],
    })
  );

  app.use(express.json({ limit: '1mb' }));

  // Root info
  app.get('/', (_req, res) => {
    res.json({
      name: 'Twiggy Genie API & MCP Server',
      version: '1.0.0',
      endpoints: {
        health: '/health',
        evalToken: 'POST /api/eval/token',
        restApi: '/api/*',
        mcp: '/mcp (Streamable HTTP, Bearer Auth)',
      },
    });
  });

  // Health check
  app.use(healthRouter);

  // Commerce REST API
  app.use('/api/auth', authRouter);
  app.use('/api/eval', evalRouter);
  app.use('/api/profile', profileRouter);
  app.use('/api/restaurants', restaurantRouter);
  app.use('/api/cart', cartRouter);
  app.use('/api/orders', orderRouter);
  app.use('/api/chat', chatRouter);

  // Remote MCP Server (Streamable HTTP, Bearer Auth) mounted at exact path /mcp
  app.use(
    '/mcp',
    createMcpExpressRouter({
      verifyToken: verifyBearerToken,
      async executeTool(user, toolName, args) {
        const res = await executeToolWithTrace(user, toolName, args);
        return { ok: res.ok, data: res.data, error: res.error };
      },
    })
  );

  // 404 fallback
  app.use((_req, res) => {
    res.status(404).json({
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found.',
      },
    });
  });

  // Centralized error handler
  app.use(errorHandler);

  return app;
}
