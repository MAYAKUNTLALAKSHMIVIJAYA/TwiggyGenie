import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Loader2, MapPin, Package, RefreshCw, XCircle } from 'lucide-react';
import { api } from '../services/api';
import type { Order } from '../types';

const LIFECYCLE = ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'] as const;

export function OrdersPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOrders = async () => {
    try {
      const res = await api.listOrders();
      setOrders(res.orders);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load orders.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();

    // Real-time SSE updates from order status simulator
    const es = new EventSource(api.orderStreamUrl());
    es.addEventListener('order_update', (evt) => {
      try {
        const updated = JSON.parse((evt as MessageEvent).data) as Order;
        setOrders((prev) => {
          const exists = prev.some((o) => o.id === updated.id);
          if (!exists) return [updated, ...prev];
          return prev.map((o) => (o.id === updated.id ? updated : o));
        });
      } catch {
        // ignore parse error
      }
    });

    return () => es.close();
  }, []);

  const handleCancel = async (orderId: string) => {
    try {
      const res = await api.cancelOrder(orderId, 'Cancelled by user from Orders page');
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not cancel order.');
    }
  };

  return (
    <div className="h-full overflow-y-auto scrollbar-thin p-6 lg:p-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-charcoal">Order Tracking</h1>
          <p className="text-sm text-mutedInk mt-0.5">
            Live updates streamed from the background order simulator via SSE.
          </p>
        </div>
        <button
          type="button"
          onClick={loadOrders}
          className="px-3.5 py-2 rounded-xl border border-borderWarm bg-white hover:bg-warm text-xs font-bold flex items-center gap-1.5"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-xs text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-20 flex items-center justify-center gap-2 text-sm text-mutedInk">
          <Loader2 className="w-5 h-5 animate-spin text-coral-500" /> Loading orders...
        </div>
      ) : orders.length === 0 ? (
        <div className="py-20 text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-warm flex items-center justify-center mx-auto text-mutedInk">
            <Package className="w-6 h-6" />
          </div>
          <p className="text-sm font-bold text-charcoal">No orders placed yet</p>
          <p className="text-xs text-mutedInk">Place an order through Genie Chat or Explore to track it live here.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => {
            const activeIdx = LIFECYCLE.indexOf(order.status as (typeof LIFECYCLE)[number]);
            const cancelled = order.status === 'CANCELLED';

            return (
              <div
                key={order.id}
                className="rounded-3xl bg-white border border-borderWarm p-6 shadow-card space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-coral-600">{order.id}</span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          cancelled
                            ? 'bg-red-50 text-red-700'
                            : order.status === 'DELIVERED'
                              ? 'bg-emerald-50 text-leaf'
                              : 'bg-coral-50 text-coral-600'
                        }`}
                      >
                        {order.status.replace(/_/g, ' ')}
                      </span>
                    </div>
                    <h3 className="text-base font-extrabold text-charcoal mt-1">{order.restaurantName}</h3>
                    <p className="text-xs text-mutedInk flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3.5 h-3.5 text-coral-500" />
                      {order.deliveryAddress}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-lg font-extrabold text-charcoal">₹{order.total}</p>
                    {!cancelled && order.status !== 'DELIVERED' && (
                      <p className="text-xs text-mutedInk flex items-center justify-end gap-1">
                        <Clock className="w-3.5 h-3.5 text-coral-500" />~{order.estimatedDeliveryMinutes} min
                      </p>
                    )}
                  </div>
                </div>

                {/* Timeline */}
                {cancelled ? (
                  <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 flex items-center gap-2 text-xs text-red-700 font-medium">
                    <XCircle className="w-4 h-4 shrink-0" />
                    <span>Cancelled{order.cancelReason ? ` — ${order.cancelReason}` : ''}</span>
                  </div>
                ) : (
                  <div className="grid grid-cols-5 gap-2 pt-1">
                    {LIFECYCLE.map((step, i) => {
                      const done = i <= activeIdx;
                      return (
                        <div key={step} className="space-y-1.5">
                          <div
                            className={`h-2 rounded-full transition-all ${
                              done ? 'bg-coral-500' : 'bg-warm'
                            }`}
                          />
                          <p
                            className={`text-[10px] font-bold flex items-center gap-1 truncate ${
                              done ? 'text-charcoal' : 'text-mutedInk/60'
                            }`}
                          >
                            {done && <CheckCircle2 className="w-3 h-3 text-coral-500 shrink-0" />}
                            <span className="truncate">{step.replace(/_/g, ' ')}</span>
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="border-t border-borderWarm pt-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="text-mutedInk">
                    {order.items.map((i) => `${i.quantity}x ${i.dishNameSnapshot}`).join(', ')}
                  </div>
                  {order.canCancel && (
                    <button
                      type="button"
                      onClick={() => handleCancel(order.id)}
                      className="px-3.5 py-1.5 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 font-bold transition-colors"
                    >
                      Cancel Order
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
