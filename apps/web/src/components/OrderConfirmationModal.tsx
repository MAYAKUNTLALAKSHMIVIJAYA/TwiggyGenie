import { useState } from 'react';
import { AlertTriangle, CheckCircle2, Clock, MapPin, ShieldCheck, X } from 'lucide-react';
import type { OrderPreview } from '../types';

interface OrderConfirmationModalProps {
  preview: OrderPreview;
  submitting: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: (acknowledgeHighTotal: boolean) => void;
}

export function OrderConfirmationModal({
  preview,
  submitting,
  error,
  onCancel,
  onConfirm,
}: OrderConfirmationModalProps) {
  const [ackChecked, setAckChecked] = useState(preview.acknowledgedHighTotal);
  const needsAck = preview.requiresHighTotalAcknowledgement && !preview.acknowledgedHighTotal;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-lg rounded-3xl bg-white border border-borderWarm shadow-soft overflow-hidden">
        <div className="px-6 py-4 border-b border-borderWarm flex items-center justify-between bg-cream/60">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-coral-50 text-coral-600 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold text-charcoal">Confirm Your Order</h3>
              <p className="text-xs text-mutedInk">Two-step verified checkout preview</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-xl text-mutedInk hover:bg-warm hover:text-charcoal transition-colors"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto scrollbar-thin">
          <div className="rounded-2xl bg-cream border border-borderWarm p-4 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm text-charcoal">{preview.restaurantName}</span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-borderWarm text-charcoal font-medium">
                <Clock className="w-3 h-3 text-coral-500" />~{preview.estimatedDeliveryMinutes} min
              </span>
            </div>
            <div className="flex items-start gap-1.5 text-mutedInk">
              <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0 text-coral-500" />
              <span>{preview.deliveryAddress}</span>
            </div>
            <div className="text-[11px] font-mono text-mutedInk pt-1">
              Confirmation ID: <span className="text-charcoal font-semibold">{preview.confirmationId}</span>
            </div>
          </div>

          <div className="divide-y divide-borderWarm border border-borderWarm rounded-2xl overflow-hidden">
            {preview.items.map((item) => (
              <div key={item.dishId} className="px-4 py-3 flex items-center justify-between text-sm bg-white">
                <div>
                  <span className="font-semibold text-charcoal">{item.quantity}x </span>
                  <span className="text-charcoal">{item.dishName}</span>
                </div>
                <span className="font-semibold text-charcoal">₹{item.unitPrice * item.quantity}</span>
              </div>
            ))}
          </div>

          <div className="space-y-1.5 text-sm px-1">
            <div className="flex justify-between text-mutedInk">
              <span>Subtotal</span>
              <span>₹{preview.subtotal}</span>
            </div>
            <div className="flex justify-between text-mutedInk">
              <span>Delivery Fee</span>
              <span>₹{preview.deliveryFee}</span>
            </div>
            <div className="flex justify-between text-base font-extrabold text-charcoal pt-2 border-t border-borderWarm">
              <span>Final Total</span>
              <span>₹{preview.total}</span>
            </div>
          </div>

          {preview.warnings.length > 0 && (
            <div className="rounded-2xl bg-amber-50 border border-amber-200 p-3.5 space-y-1.5">
              {preview.warnings.map((w, idx) => (
                <div key={idx} className="flex items-start gap-2 text-xs text-amber-900">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          )}

          {needsAck && (
            <label className="flex items-start gap-2.5 p-3 rounded-2xl border border-amber-300 bg-amber-50/70 cursor-pointer text-xs text-amber-950">
              <input
                type="checkbox"
                checked={ackChecked}
                onChange={(e) => setAckChecked(e.target.checked)}
                className="mt-0.5 accent-coral-500 rounded"
              />
              <span>
                I understand the order total of <strong>₹{preview.total}</strong> exceeds ₹2,000 and I want to proceed with generating a confirmed order.
              </span>
            </label>
          )}

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700">
              {error}
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-borderWarm bg-cream/40 flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={submitting}
            className="flex-1 py-3 rounded-2xl border border-borderWarm bg-white hover:bg-warm text-sm font-semibold text-charcoal transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirm(ackChecked)}
            disabled={submitting || (needsAck && !ackChecked)}
            className="flex-1 py-3 rounded-2xl bg-coral-500 hover:bg-coral-600 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{submitting ? 'Placing Order...' : 'Confirm & Place Order'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
