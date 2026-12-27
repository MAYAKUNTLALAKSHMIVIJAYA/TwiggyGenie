import { beforeAll, afterAll, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import request from 'supertest';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { MCP_TOOL_NAMES } from '@twiggy/shared';
import { createApp } from '../../apps/api/src/app.js';
import { getDb, closeDb } from '../../apps/api/src/db/client.js';
import { seedDatabase } from '../../apps/api/src/db/seed-runner.js';

process.env.PGLITE_MEMORY = 'true';

let server: Server;
let baseUrl: string;

beforeAll(async () => {
  const db = await getDb();
  await seedDatabase(db, { silent: true });
  const app = createApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address() as { port: number };
      baseUrl = `http://127.0.0.1:${addr.port}`;
      resolve();
    });
  });
});

afterAll(async () => {
  server?.close();
  await closeDb();
});

describe('MCP Remote Server (/mcp Streamable HTTP)', () => {
  it('rejects unauthenticated and invalid-token MCP requests with 401', async () => {
    const noAuth = await request(baseUrl).post('/mcp').send({ jsonrpc: '2.0', method: 'tools/list', id: 1 });
    expect(noAuth.status).toBe(401);

    const badAuth = await request(baseUrl)
      .post('/mcp')
      .set('Authorization', 'Bearer bad-token')
      .send({ jsonrpc: '2.0', method: 'tools/list', id: 1 });
    expect(badAuth.status).toBe(401);
  });

  it('completes real MCP handshake, discovers exact 8 tools, and executes full safe checkout', async () => {
    const tokRes = await request(baseUrl).post('/api/eval/token').send({
      diet: 'veg',
      allergens: ['peanut'],
      city: 'Bengaluru',
      budget: 1000,
    });
    expect(tokRes.status).toBe(201);
    const token = tokRes.body.token as string;

    const transport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`), {
      requestInit: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    });
    const client = new Client({ name: 'twiggy-test-client', version: '1.0.0' });
    await client.connect(transport);

    // Discover exact 8 tools
    const toolsList = await client.listTools();
    const names = toolsList.tools.map((t) => t.name).sort();
    expect(names).toEqual([...MCP_TOOL_NAMES].sort());

    // 1. search_restaurants
    const searchRes = await client.callTool({
      name: 'search_restaurants',
      arguments: { city: 'Bengaluru', diet: 'veg', max_price: 400 },
    });
    expect(searchRes.isError).toBeFalsy();

    // 2. get_menu R001
    const menuRes = await client.callTool({
      name: 'get_menu',
      arguments: { restaurant_id: 'R001' },
    });
    expect(menuRes.isError).toBeFalsy();
    const menuData = JSON.parse((menuRes.content[0] as { text: string }).text);
    expect(menuData.data.restaurant.id).toBe('R001');

    // 3. add_to_cart D0001
    const addRes = await client.callTool({
      name: 'add_to_cart',
      arguments: { dish_id: 'D0001', quantity: 1 },
    });
    expect(addRes.isError).toBeFalsy();

    // 4. view_cart
    const cartRes = await client.callTool({ name: 'view_cart', arguments: {} });
    expect(cartRes.isError).toBeFalsy();

    // Invalid place_order without preview rejected
    const badPlace = await client.callTool({
      name: 'place_order',
      arguments: { confirmation_id: 'cfm_invalid_attempt' },
    });
    expect(badPlace.isError).toBe(true);

    // 5. preview_order
    const prevRes = await client.callTool({
      name: 'preview_order',
      arguments: { delivery_instructions: 'Ring bell twice' },
    });
    expect(prevRes.isError).toBeFalsy();
    const prevData = JSON.parse((prevRes.content[0] as { text: string }).text);
    const confirmationId = prevData.data.confirmation_id as string;
    expect(confirmationId).toMatch(/^cfm_/);

    // 6. place_order
    const placeRes = await client.callTool({
      name: 'place_order',
      arguments: { confirmation_id: confirmationId },
    });
    expect(placeRes.isError).toBeFalsy();
    const placeData = JSON.parse((placeRes.content[0] as { text: string }).text);
    const orderId = placeData.data.order_id as string;

    // 7. track_order
    const trackRes = await client.callTool({
      name: 'track_order',
      arguments: { order_id: orderId },
    });
    expect(trackRes.isError).toBeFalsy();

    // 8. cancel_order
    const cancelRes = await client.callTool({
      name: 'cancel_order',
      arguments: { order_id: orderId, reason: 'MCP test complete' },
    });
    expect(cancelRes.isError).toBeFalsy();

    await client.close();
  });
});
