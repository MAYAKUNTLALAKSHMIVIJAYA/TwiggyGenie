import { env } from './config/env.js';
import { getDb, closeDb } from './db/client.js';
import { seedDatabase } from './db/seed-runner.js';
import { startOrderSimulator, stopOrderSimulator } from './simulator/orderSimulator.js';
import { createApp } from './app.js';

async function bootstrap() {
  const db = await getDb();
  console.log(`[db] Connected using mode: ${db.mode}`);

  const seeded = await seedDatabase(db);
  console.log(`[db] Dataset ready: ${seeded.restaurants} restaurants, ${seeded.dishes} dishes`);

  const app = createApp();
  const server = app.listen(env.PORT, () => {
    console.log(`[api] Twiggy Genie listening on http://localhost:${env.PORT}`);
    console.log(`[mcp] Streamable HTTP MCP endpoint ready at http://localhost:${env.PORT}/mcp`);
    console.log(
      `[llm] Provider: ${env.LLM_PROVIDER} (configured: ${Boolean(
        (env.LLM_PROVIDER === 'gemini' && env.GEMINI_API_KEY) ||
          (env.LLM_PROVIDER === 'openai' && env.OPENAI_API_KEY)
      )})`
    );
  });

  startOrderSimulator(env.ORDER_SIMULATOR_INTERVAL_MS);

  const shutdown = async () => {
    console.log('\n[api] Shutting down gracefully...');
    stopOrderSimulator();
    server.close();
    await closeDb();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('[api] Fatal startup error:', err);
  process.exit(1);
});
