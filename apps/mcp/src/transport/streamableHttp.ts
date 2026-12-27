import { Router, type Request, type Response } from 'express';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { ERROR_CODES } from '@twiggy/shared';
import { extractMcpBearerToken } from '../auth/verifyToken.js';
import { createTwiggyMcpServer } from '../tools/registerTools.js';
import type { McpServiceDeps } from '../types.js';

export function createMcpExpressRouter(deps: McpServiceDeps): Router {
  const router = Router();

  const handleAuthenticatedMcp = async (req: Request, res: Response) => {
    const token = extractMcpBearerToken(req);
    if (!token) {
      res.status(401).json({
        error: {
          code: ERROR_CODES.UNAUTHORIZED,
          message: 'Missing Authorization: Bearer <token> header for MCP request.',
        },
      });
      return;
    }

    let user;
    try {
      user = await deps.verifyToken(token);
    } catch (err) {
      res.status(401).json({
        error: {
          code: ERROR_CODES.UNAUTHORIZED,
          message: err instanceof Error ? err.message : 'Invalid or expired bearer token.',
        },
      });
      return;
    }

    // Stateless Streamable HTTP transport: works cleanly across MCP Inspector,
    // Claude Desktop, Cursor, automated test harnesses, and cloud deployments.
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });

    const server = createTwiggyMcpServer(user, deps);

    res.on('close', () => {
      transport.close().catch(() => {});
      server.close().catch(() => {});
    });

    try {
      await server.connect(transport);
      await transport.handleRequest(req, res, req.body);
    } catch (err) {
      console.error('[mcp] transport error:', err);
      if (!res.headersSent) {
        res.status(500).json({
          jsonrpc: '2.0',
          error: {
            code: -32603,
            message: err instanceof Error ? err.message : 'Internal MCP server error',
          },
          id: null,
        });
      }
    }
  };

  router.post('/', handleAuthenticatedMcp);

  // Return 405 Method Not Allowed for GET/DELETE in stateless JSON mode per MCP Streamable HTTP spec,
  // but still check auth first so unauthenticated probes are clearly rejected with 401.
  router.get('/', async (req, res) => {
    const token = extractMcpBearerToken(req);
    if (!token) {
      res.status(401).json({
        error: {
          code: ERROR_CODES.UNAUTHORIZED,
          message: 'Missing Authorization: Bearer <token> header for MCP request.',
        },
      });
      return;
    }
    try {
      await deps.verifyToken(token);
    } catch {
      res.status(401).json({
        error: {
          code: ERROR_CODES.UNAUTHORIZED,
          message: 'Invalid or expired bearer token.',
        },
      });
      return;
    }
    res.status(405).json({
      jsonrpc: '2.0',
      error: {
        code: -32000,
        message: 'Stateless MCP endpoint accepts POST requests with Streamable HTTP JSON-RPC.',
      },
      id: null,
    });
  });

  router.delete('/', (_req, res) => {
    res.status(405).json({
      jsonrpc: '2.0',
      error: {
        code: -32000,
        message: 'Session termination is not needed in stateless MCP mode.',
      },
      id: null,
    });
  });

  return router;
}
