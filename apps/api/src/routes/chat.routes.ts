import { Router } from 'express';
import { chatRequestSchema } from '@twiggy/shared';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import {
  createConversation,
  getConversationWithMessages,
  listConversations,
} from '../services/conversation.service.js';
import { runGenieAgent } from '../services/agent.service.js';

export const chatRouter = Router();

chatRouter.use(requireAuth);

chatRouter.get('/conversations', async (req, res, next) => {
  try {
    const conversations = await listConversations(req.user!.id);
    res.json({ conversations });
  } catch (err) {
    next(err);
  }
});

chatRouter.post('/conversations', async (req, res, next) => {
  try {
    const title = typeof req.body?.title === 'string' ? req.body.title : 'New Conversation';
    const conversation = await createConversation(req.user!.id, title);
    res.status(201).json({ conversation });
  } catch (err) {
    next(err);
  }
});

chatRouter.get('/conversations/:id', async (req, res, next) => {
  try {
    const conversation = await getConversationWithMessages(req.user!.id, String(req.params.id));
    res.json({ conversation });
  } catch (err) {
    next(err);
  }
});

// Non-streaming JSON endpoint (great for eval scripts & API tests)
chatRouter.post('/message', validateBody(chatRequestSchema), async (req, res, next) => {
  try {
    const result = await runGenieAgent({
      user: req.user!,
      conversationId: req.body.conversationId,
      message: req.body.message,
      acknowledgeHighTotal: req.body.acknowledgeHighTotal,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

// Streaming SSE endpoint for the Genie Web Chat interface
chatRouter.post('/stream', validateBody(chatRequestSchema), async (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const send = (event: string, data: unknown) => {
    if (!res.writableEnded) {
      res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
    }
  };

  try {
    const result = await runGenieAgent({
      user: req.user!,
      conversationId: req.body.conversationId,
      message: req.body.message,
      acknowledgeHighTotal: req.body.acknowledgeHighTotal,
      callbacks: {
        onToken: (chunk) => send('token', { chunk }),
        onToolStart: (toolName, inputSummary) => send('tool_start', { toolName, inputSummary }),
        onToolEnd: (trace) => send('tool_end', { trace }),
        onCartUpdate: (cart) => send('cart_update', { cart }),
        onPreviewUpdate: (preview) => send('preview_update', { preview }),
      },
    });
    send('done', result);
  } catch (err) {
    send('error', {
      message: err instanceof Error ? err.message : 'Something went wrong while processing your message.',
    });
  } finally {
    if (!res.writableEnded) res.end();
  }
});
