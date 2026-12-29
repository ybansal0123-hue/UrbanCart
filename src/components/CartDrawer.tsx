import React from 'react';
import { Minus, Plus, Trash2, X, ArrowRight } from 'lucide-react';
import { formatINR } from '../../shared/shipping';
import { useCart } from '../context/CartContext';
import { SafeImage } from './SafeImage';

interface CartDrawerProps {
  onCheckout: () => void;
}

export function CartDrawer({ onCheckout }: CartDrawerProps) {
  const {
    items,
    codAvailable,
    isDrawerOpen,
    closeDrawer,
    updateQuantity,
    removeItem,
    breakdown,
  } = useCart();

  if (!isDrawerOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        aria-label="Close shopping bag"
        onClick={closeDrawer}
        className="fixed inset-0 bg-black/40 transition-opacity cursor-default"
      />
      <aside
        aria-label="Shopping bag"
        className="relative w-full max-w-md bg-white h-full flex flex-col border-l border-[#E5E5E0] shadow-xl"
      >
        <div className="px-6 py-5 border-b border-[#E5E5E0] flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#0A0A0A]">
              Shopping Bag
            </h2>
            <p className="text-xs text-[#57534E] mt-0.5 tabular-nums">
              {items.reduce((sum, i) => sum + i.quantity, 0)} item(s)
            </p>
          </div>
          <button
            type="button"
            onClick={closeDrawer}
            aria-label="Close bag"
            className="p-2 text-[#57534E] hover:text-[#0A0A0A] hover:bg-[#F7F7F5] transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-4">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-16">
              <p className="font-display text-base font-medium text-[#0A0A0A] mb-1">
                Your bag is empty
              </p>
              <p className="text-sm text-[#57534E] mb-6 max-w-[28ch]">
                Explore the collection to add products to your bag.
              </p>
              <button
                type="button"
                onClick={closeDrawer}
                className="px-5 py-2.5 border border-[#0A0A0A] text-sm font-medium text-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-white transition-colors cursor-pointer"
              >
                Continue Shopping
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#E5E5E0]">
              {items.map((item) => (
                <li key={item.productId} className="py-5 flex gap-4">
                  <div className="w-20 h-20 bg-[#F7F7F5] shrink-0 overflow-hidden">
                    <SafeImage
                      src={item.image}
                      alt={item.name}
                      fallbackLabel={item.name}
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-semibold text-[#0A0A0A] leading-snug truncate">
                        {item.name}
                      </p>
                      <button
                        type="button"
                        onClick={() => removeItem(item.productId)}
                        aria-label={`Remove ${item.name}`}
                        className="text-[#78716C] hover:text-[#B91C1C] transition-colors shrink-0 p-1 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <p className="text-xs text-[#57534E] mt-1 font-mono tabular-nums">
                      {formatINR(item.price)} each
                      {!item.allowCod && (
                        <span className="font-sans text-[#B45309]"> · Online payment only</span>
                      )}
                    </p>
                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center border border-[#E5E5E0]">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                          aria-label="Decrease quantity"
                          className="w-8 h-8 flex items-center justify-center text-[#0A0A0A] hover:bg-[#F7F7F5] transition-colors cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-9 text-center text-xs font-mono font-medium tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                          aria-label="Increase quantity"
                          className="w-8 h-8 flex items-center justify-center text-[#0A0A0A] hover:bg-[#F7F7F5] transition-colors cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <span className="text-sm font-semibold text-[#0A0A0A] font-mono tabular-nums">
                        {formatINR(item.price * item.quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-[#E5E5E0] bg-[#F7F7F5] px-6 py-5 space-y-4">
            {!codAvailable && (
              <p className="text-xs text-[#92400E] bg-[#FFFBEB] border border-[#D97706]/30 p-3">
                COD is unavailable currently for an item in your bag. Online Payment (UPI) will be used at checkout.
              </p>
            )}
            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-[#57534E]">
                <span>Product subtotal</span>
                <span className="font-mono tabular-nums text-[#0A0A0A]">
                  {formatINR(breakdown.subtotal)}
                </span>
              </div>
              <div className="flex justify-between text-[#57534E]">
                <span>Shipping charge</span>
                <span className="font-mono tabular-nums text-[#0A0A0A]">
                  {breakdown.shippingCharge === 0
                    ? 'Free'
                    : formatINR(breakdown.shippingCharge)}
                </span>
              </div>
              <div className="pt-2 border-t border-[#E5E5E0] flex justify-between text-base font-semibold text-[#0A0A0A]">
                <span>Total payable</span>
                <span className="font-mono tabular-nums">
                  {formatINR(breakdown.finalAmount)}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                closeDrawer();
                onCheckout();
              }}
              className="w-full py-3.5 px-5 bg-[#0A0A0A] text-white text-sm font-medium hover:bg-neutral-800 transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </aside>
    </div>
  );
}
