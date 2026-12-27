import { Router } from 'express';
import { cancelOrderSchema, placeOrderSchema, previewOrderSchema } from '@twiggy/shared';
import { requireAuth } from '../middleware/auth.js';
import { validateBody } from '../middleware/validate.js';
import {
  cancelOrder,
  getOrderById,
  listUserOrders,
  placeOrder,
  previewOrder,
} from '../services/order.service.js';
import { subscribeOrderEvents } from '../simulator/orderSimulator.js';

export const orderRouter = Router();

orderRouter.use(requireAuth);

// Real-time SSE stream for authenticated user's order updates
orderRouter.get('/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  const send = (event: string, data: unknown) => {
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  send('connected', { userId: req.user!.id, timestamp: new Date().toISOString() });

  const unsubscribe = subscribeOrderEvents(req.user!.id, (order) => {
    send('order_update', order);
  });

  const heartbeat = setInterval(() => {
    res.write(': heartbeat\n\n');
  }, 20000);

  req.on('close', () => {
    clearInterval(heartbeat);
    unsubscribe();
  });
});

orderRouter.post('/preview', validateBody(previewOrderSchema), async (req, res, next) => {
  try {
    const preview = await previewOrder(req.user!, {
      deliveryInstructions: req.body.deliveryInstructions ?? req.body.delivery_instructions,
      acknowledgeHighTotal: req.body.acknowledgeHighTotal ?? req.body.acknowledge_high_total,
    });
    res.json({ preview });
  } catch (err) {
    next(err);
  }
});

orderRouter.post('/', validateBody(placeOrderSchema), async (req, res, next) => {
  try {
    const confirmationId = req.body.confirmationId ?? req.body.confirmation_id;
    const order = await placeOrder(req.user!, confirmationId);
    res.status(201).json({ order });
  } catch (err) {
    next(err);
  }
});

orderRouter.get('/', async (req, res, next) => {
  try {
    const orders = await listUserOrders(req.user!);
    res.json({ orders });
  } catch (err) {
    next(err);
  }
});

orderRouter.get('/:id', async (req, res, next) => {
  try {
    const order = await getOrderById(req.user!, String(req.params.id));
    res.json({ order });
  } catch (err) {
    next(err);
  }
});

orderRouter.post('/:id/cancel', validateBody(cancelOrderSchema), async (req, res, next) => {
  try {
    const order = await cancelOrder(req.user!, String(req.params.id), req.body.reason);
    res.json({ order });
  } catch (err) {
    next(err);
  }
});
