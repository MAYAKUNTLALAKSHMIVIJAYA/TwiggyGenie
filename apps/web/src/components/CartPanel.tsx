import { AlertTriangle, Clock, Minus, Plus, ShoppingBag, Trash2, ArrowRight } from 'lucide-react';
import type { Cart } from '../types';

interface CartPanelProps {
  cart: Cart | null;
  busy?: boolean;
  onUpdateQty: (itemId: string, qty: number) => void;
  onRemoveItem: (itemId: string) => void;
  onClearCart: () => void;
  onPreviewCheckout: () => void;
}

export function CartPanel({
  cart,
  busy = false,
  onUpdateQty,
  onRemoveItem,
  onClearCart,
  onPreviewCheckout,
}: CartPanelProps) {
  const isEmpty = !cart || cart.items.length === 0;

  return (
    <aside className="flex flex-col h-full bg-white border-l border-borderWarm">
      <div className="px-5 py-4 border-b border-borderWarm flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-coral-50 text-coral-600 flex items-center justify-center">
            <ShoppingBag className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-charcoal">Live Cart</h2>
            <p className="text-[11px] text-mutedInk">
              {isEmpty ? 'No items yet' : `${cart.itemCount} item${cart.itemCount === 1 ? '' : 's'} • ${cart.restaurantName}`}
            </p>
          </div>
        </div>
        {!isEmpty && (
          <button
            type="button"
            onClick={onClearCart}
            disabled={busy}
            className="text-xs font-medium text-mutedInk hover:text-red-600 transition-colors disabled:opacity-50"
          >
            Clear
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto scrollbar-thin p-4 space-y-3">
        {isEmpty ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-4 py-12">
            <div className="w-14 h-14 rounded-2xl bg-warm flex items-center justify-center mb-3 text-mutedInk">
              <ShoppingBag className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold text-charcoal">Your cart is empty</p>
            <p className="text-xs text-mutedInk mt-1 leading-relaxed">
              Ask Genie to find dishes or browse restaurants. Updates appear here in real time.
            </p>
          </div>
        ) : (
          <>
            {cart.estimatedDeliveryMinutes && (
              <div className="flex items-center justify-between rounded-xl bg-cream border border-borderWarm px-3 py-2 text-xs">
                <span className="flex items-center gap-1.5 text-mutedInk">
                  <Clock className="w-3.5 h-3.5 text-coral-500" />
                  Est. delivery
                </span>
                <span className="font-semibold text-charcoal">
                  ~{cart.estimatedDeliveryMinutes} min
                  {cart.etaSource === 'city_fallback' ? ' (city est.)' : ''}
                </span>
              </div>
            )}

            {cart.requiresHighTotalAcknowledgement && (
              <div className="flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 px-3 py-2.5 text-xs text-amber-900">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <span>
                  Total exceeds <strong>₹2,000</strong>. Explicit acknowledgement will be required before placing the order.
                </span>
              </div>
            )}

            <div className="space-y-2.5">
              {cart.items.map((item) => (
                <div
                  key={item.id}
                  className="rounded-2xl border border-borderWarm bg-cream/40 p-3 space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`w-2.5 h-2.5 rounded-sm border shrink-0 flex items-center justify-center ${
                            item.vegType === 'veg'
                              ? 'border-leaf'
                              : item.vegType === 'egg'
                                ? 'border-amber-500'
                                : 'border-red-600'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              item.vegType === 'veg'
                                ? 'bg-leaf'
                                : item.vegType === 'egg'
                                  ? 'bg-amber-500'
                                  : 'bg-red-600'
                            }`}
                          />
                        </span>
                        <p className="text-sm font-semibold text-charcoal truncate">{item.dishName}</p>
                      </div>
                      <p className="text-[11px] text-mutedInk mt-0.5">
                        ₹{item.unitPrice} each
                        {item.jainFriendly ? ' • Jain' : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveItem(item.id)}
                      disabled={busy}
                      className="p-1 text-mutedInk hover:text-red-600 transition-colors disabled:opacity-40"
                      title="Remove item"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between">
                    <div className="inline-flex items-center rounded-xl border border-borderWarm bg-white overflow-hidden">
                      <button
                        type="button"
                        onClick={() =>
                          item.quantity > 1 ? onUpdateQty(item.id, item.quantity - 1) : onRemoveItem(item.id)
                        }
                        disabled={busy}
                        className="px-2.5 py-1.5 text-charcoal hover:bg-warm transition-colors disabled:opacity-40"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="px-3 text-xs font-bold text-charcoal">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.id, item.quantity + 1)}
                        disabled={busy}
                        className="px-2.5 py-1.5 text-charcoal hover:bg-warm transition-colors disabled:opacity-40"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <span className="text-sm font-bold text-charcoal">₹{item.lineTotal}</span>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {!isEmpty && (
        <div className="border-t border-borderWarm p-4 bg-cream/50 space-y-3">
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between text-mutedInk">
              <span>Subtotal</span>
              <span className="font-medium text-charcoal">₹{cart.subtotal}</span>
            </div>
            <div className="flex justify-between text-mutedInk">
              <span>Delivery fee</span>
              <span className="font-medium text-charcoal">₹{cart.deliveryFee}</span>
            </div>
            <div className="flex justify-between text-sm font-extrabold text-charcoal pt-1.5 border-t border-borderWarm">
              <span>Total</span>
              <span>₹{cart.total}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={onPreviewCheckout}
            disabled={busy}
            className="w-full py-3 px-4 rounded-2xl bg-coral-500 hover:bg-coral-600 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-sm transition-all disabled:opacity-60"
          >
            <span>Checkout Preview</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      )}
    </aside>
  );
}
