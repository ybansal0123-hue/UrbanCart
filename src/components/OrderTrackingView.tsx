import React, { useEffect, useMemo, useState } from 'react';
import { ExternalLink, Search } from 'lucide-react';
import {
  formatINR,
  formatPaymentMethodLabel,
  isSafeTrackingUrl,
  type OrderRecord,
  type OrderStatus,
} from '../../shared/shipping';
import { useAuth } from '../context/AuthContext';
import {
  cancelCustomerOrder,
  fetchCustomerOrders,
  formatOrderDate,
} from '../lib/storefrontService';

const WORKFLOW_STEPS: OrderStatus[] = [
  'Pending Confirmation',
  'Confirmed',
  'Processing',
  'Shipped',
  'Delivered',
];

function statusTextColor(status: OrderStatus): string {
  switch (status) {
    case 'Confirmed':
    case 'Delivered':
      return 'text-[#15803D]';
    case 'Shipped':
      return 'text-[#1D4ED8]';
    case 'Cancelled':
      return 'text-[#B91C1C]';
    default:
      return 'text-[#B45309]';
  }
}

export function OrderTrackingView() {
  const { user, authReady, signInWithGoogle } = useAuth();
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const loadOrders = async (uid: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchCustomerOrders(uid);
      setOrders(data);
    } catch (err) {
      let msg = err instanceof Error ? err.message : 'Unable to load your orders.';
      try {
        const parsed = JSON.parse(msg) as { error?: string };
        if (parsed.error) msg = parsed.error;
      } catch {
        // plain text
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!authReady || !user) {
      setOrders([]);
      return;
    }
    void loadOrders(user.uid);
  }, [authReady, user]);

  const filtered = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return orders;
    return orders.filter(
      (o) =>
        o.orderId.toLowerCase().includes(q) ||
        o.phone.includes(q) ||
        o.trackingNumber.toLowerCase().includes(q)
    );
  }, [orders, searchTerm]);

  const handleCancel = async (orderId: string) => {
    if (!user) return;
    setCancellingId(orderId);
    try {
      await cancelCustomerOrder(orderId);
      await loadOrders(user.uid);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not cancel order.');
    } finally {
      setCancellingId(null);
    }
  };

  return (
    <main className="max-w-[1080px] mx-auto px-5 md:px-8 py-10 md:py-14">
      <div className="mb-8 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#57534E] mb-2">Customer Portal</p>
          <h1 className="font-display text-3xl md:text-4xl font-semibold tracking-tight text-[#0A0A0A]">
            Track Orders
          </h1>
        </div>
        {user && (
          <form role="search" onSubmit={(e) => e.preventDefault()} className="relative w-full md:w-72">
            <label htmlFor="order-search" className="sr-only">
              Filter by Order ID or phone
            </label>
            <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
            <input
              id="order-search"
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Filter by Order ID or phone"
              className="w-full pl-9 pr-3 py-2 text-sm border border-[#E5E5E0] bg-white focus:border-[#0A0A0A]"
            />
          </form>
        )}
      </div>

      {!authReady ? (
        <div className="py-12 text-sm text-[#57534E]">Checking account status…</div>
      ) : !user ? (
        <div className="border border-[#E5E5E0] bg-[#F7F7F5] p-10 text-center">
          <h2 className="font-display text-xl font-semibold text-[#0A0A0A] mb-2">
            Sign in to view your orders
          </h2>
          <p className="text-sm text-[#57534E] max-w-md mx-auto mb-6">
            For your privacy, order receipts, phone numbers, and delivery addresses are only accessible to the verified account that placed them.
          </p>
          <button
            type="button"
            onClick={() => signInWithGoogle()}
            className="px-6 py-3 bg-[#0A0A0A] text-white text-sm font-medium hover:bg-neutral-800 transition-colors cursor-pointer"
          >
            Sign in with Google
          </button>
        </div>
      ) : loading ? (
        <div className="space-y-4">
          {[1, 2].map((n) => (
            <div key={n} className="h-44 bg-[#F7F7F5] border border-[#E5E5E0] animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="border border-[#B91C1C]/30 bg-[#FEF2F2] p-6 text-sm text-[#B91C1C]">
          {error}
        </div>
      ) : filtered.length === 0 ? (
        <div className="border border-[#E5E5E0] bg-[#F7F7F5] p-12 text-center">
          <h2 className="font-display text-lg font-semibold text-[#0A0A0A] mb-1">
            {orders.length === 0 ? 'No orders placed yet' : 'No matching orders'}
          </h2>
          <p className="text-sm text-[#57534E]">
            {orders.length === 0
              ? 'Orders placed with your account will appear here with real-time fulfillment status.'
              : 'Try searching with a different Order ID or tracking number.'}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {filtered.map((order) => {
            const currentStepIdx = WORKFLOW_STEPS.indexOf(order.orderStatus);
            const isCancelled = order.orderStatus === 'Cancelled';
            return (
              <article
                key={order.orderId}
                aria-labelledby={`order-heading-${order.orderId}`}
                className="border border-[#E5E5E0] bg-white p-6 md:p-8 space-y-6"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-5 border-b border-[#E5E5E0]">
                  <div>
                    <h2
                      id={`order-heading-${order.orderId}`}
                      className="font-mono text-base font-semibold text-[#0A0A0A] tabular-nums"
                    >
                      {order.orderId}
                    </h2>
                    <p className="text-xs text-[#57534E] mt-1">
                      Placed <time>{formatOrderDate(order.createdAt)}</time> ·{' '}
                      {formatPaymentMethodLabel(order.paymentMethod)} ·{' '}
                      {order.paymentStatus}
                      {order.upiTransactionRef ? ` · Ref: ${order.upiTransactionRef}` : ''}
                    </p>
                  </div>
                  <div className="sm:text-right">
                    <p className={`text-sm font-semibold ${statusTextColor(order.orderStatus)}`}>
                      {order.orderStatus}
                    </p>
                    <p className="font-mono text-base font-semibold text-[#0A0A0A] tabular-nums mt-0.5">
                      {formatINR(order.finalAmount)}
                    </p>
                  </div>
                </div>

                {/* Progress workflow */}
                {!isCancelled && (
                  <ol
                    aria-label="Order fulfillment progress"
                    className="grid grid-cols-2 sm:grid-cols-5 gap-3"
                  >
                    {WORKFLOW_STEPS.map((step, idx) => {
                      const reached = currentStepIdx >= idx;
                      const isCurrent = currentStepIdx === idx;
                      return (
                        <li
                          key={step}
                          aria-current={isCurrent ? 'step' : undefined}
                          className="space-y-2"
                        >
                          <div
                            aria-hidden="true"
                            className={`h-1 w-full ${
                              reached ? 'bg-[#0A0A0A]' : 'bg-[#E5E5E0]'
                            }`}
                          />
                          <p
                            className={`text-xs ${
                              reached
                                ? 'font-medium text-[#0A0A0A]'
                                : 'text-[#78716C]'
                            }`}
                          >
                            {step}
                          </p>
                        </li>
                      );
                    })}
                  </ol>
                )}

                {/* Line items & tracking */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-6 pt-2">
                  <div className="md:col-span-7 space-y-2.5">
                    {order.items.map((item) => (
                      <div
                        key={`${order.orderId}-${item.productId}`}
                        className="flex justify-between gap-4 text-sm"
                      >
                        <span className="text-[#0A0A0A]">
                          {item.name}{' '}
                          <span className="text-[#57534E] font-mono">× {item.quantity}</span>
                        </span>
                        <span className="font-mono tabular-nums text-[#0A0A0A] shrink-0">
                          {formatINR(item.lineTotal)}
                        </span>
                      </div>
                    ))}
                    <div className="pt-2 border-t border-[#EFEFEA] flex justify-between text-xs text-[#57534E] font-mono tabular-nums">
                      <span>Shipping charge</span>
                      <span>
                        {order.shippingCharge === 0
                          ? 'Free'
                          : formatINR(order.shippingCharge)}
                      </span>
                    </div>
                  </div>

                  <div className="md:col-span-5 text-sm space-y-2 md:border-l md:border-[#E5E5E0] md:pl-6">
                    <p className="text-xs font-medium text-[#57534E]">Delivery & Tracking</p>
                    <p className="text-[#0A0A0A] leading-relaxed">
                      {order.address}, {order.city}, {order.state} {order.pinCode}
                    </p>
                    {order.trackingNumber ? (
                      <div className="pt-2">
                        <p className="text-xs text-[#57534E]">
                          {order.trackingCourier || 'Courier'} ·{' '}
                          <span className="font-mono text-[#0A0A0A]">
                            {order.trackingNumber}
                          </span>
                        </p>
                        {order.trackingUrl && isSafeTrackingUrl(order.trackingUrl) && (
                          <a
                            href={order.trackingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#0A0A0A] underline underline-offset-4 mt-1"
                          >
                            <span>Track parcel</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-[#78716C]">
                        Tracking details will appear once dispatched.
                      </p>
                    )}

                    {order.orderStatus === 'Pending Confirmation' && (
                      <div className="pt-3">
                        <button
                          type="button"
                          disabled={cancellingId === order.orderId}
                          onClick={() => handleCancel(order.orderId)}
                          className="text-xs font-medium text-[#B91C1C] underline underline-offset-4 hover:opacity-80 disabled:opacity-50 cursor-pointer"
                        >
                          {cancellingId === order.orderId
                            ? 'Cancelling…'
                            : 'Cancel order'}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
