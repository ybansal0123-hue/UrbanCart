import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Lock,
  MessageCircle,
  Minus,
  Plus,
  ShieldCheck,
} from 'lucide-react';
import {
  DEFAULT_UPI_ID,
  DEFAULT_WHATSAPP_NUMBER,
  buildWhatsAppOrderUrl,
  checkoutCustomerSchema,
  formatINR,
  formatPaymentMethodLabel,
  type OrderRecord,
  type PaymentMethod,
} from '../../shared/shipping';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import {
  createVerifiedOrderInFirestore,
  verifyOrderOnServer,
} from '../lib/storefrontService';
import { SafeImage } from './SafeImage';

interface CheckoutViewProps {
  onBack: () => void;
  onTrackOrders: () => void;
  onContinueShopping: () => void;
}

export function CheckoutView({
  onBack,
  onTrackOrders,
  onContinueShopping,
}: CheckoutViewProps) {
  const { user, signInWithGoogle } = useAuth();
  const { items, codAvailable, breakdown, shippingSettings, updateQuantity, clearCart } =
    useCart();

  const [customerName, setCustomerName] = useState(user?.displayName || '');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    codAvailable ? 'COD' : 'UPI_QR'
  );
  const [upiTransactionRef, setUpiTransactionRef] = useState('');
  const [upiId, setUpiId] = useState(shippingSettings.upiId || DEFAULT_UPI_ID);
  const [whatsappNumber, setWhatsappNumber] = useState(
    shippingSettings.whatsappNumber || DEFAULT_WHATSAPP_NUMBER
  );
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedUpi, setCopiedUpi] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  useEffect(() => {
    if (user?.displayName && !customerName) {
      setCustomerName(user.displayName);
    }
  }, [user?.displayName, customerName]);

  useEffect(() => {
    if (!codAvailable && paymentMethod === 'COD') {
      setPaymentMethod('UPI_QR');
    }
  }, [codAvailable, paymentMethod]);

  useEffect(() => {
    if (shippingSettings.upiId) setUpiId(shippingSettings.upiId);
    if (shippingSettings.whatsappNumber) {
      setWhatsappNumber(shippingSettings.whatsappNumber);
    }
  }, [shippingSettings.upiId, shippingSettings.whatsappNumber]);

  useEffect(() => {
    let active = true;
    fetch('/api/payments/status')
      .then((res) => res.json())
      .then((data: { upiId?: string; whatsappNumber?: string }) => {
        if (!active) return;
        if (data.upiId) setUpiId(data.upiId);
        if (data.whatsappNumber) setWhatsappNumber(data.whatsappNumber);
      })
      .catch(() => {
        // Keep defaults safely
      });
    return () => {
      active = false;
    };
  }, []);

  const upiPayLink = `upi://pay?pa=${encodeURIComponent(
    upiId
  )}&pn=${encodeURIComponent('UrbanCart')}&am=${encodeURIComponent(
    String(breakdown.finalAmount)
  )}&cu=INR&tn=${encodeURIComponent('UrbanCart Order Payment')}`;

  useEffect(() => {
    if (paymentMethod !== 'UPI_QR' || breakdown.finalAmount <= 0) {
      setQrDataUrl('');
      return;
    }
    let active = true;
    QRCode.toDataURL(upiPayLink, {
      width: 220,
      margin: 1,
      color: { dark: '#0A0A0A', light: '#FFFFFF' },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });
    return () => {
      active = false;
    };
  }, [paymentMethod, upiPayLink, breakdown.finalAmount]);

  const copyUpiId = async () => {
    try {
      await navigator.clipboard.writeText(upiId);
      setCopiedUpi(true);
      window.setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      // Clipboard unavailable in restricted context
    }
  };

  if (confirmedOrder) {
    const waUrl = buildWhatsAppOrderUrl({
      whatsappNumber,
      orderId: confirmedOrder.orderId,
      customerName: confirmedOrder.customerName,
      phone: confirmedOrder.phone,
      address: confirmedOrder.address,
      city: confirmedOrder.city,
      state: confirmedOrder.state,
      pinCode: confirmedOrder.pinCode,
      items: confirmedOrder.items,
      subtotal: confirmedOrder.subtotal,
      shippingCharge: confirmedOrder.shippingCharge,
      finalAmount: confirmedOrder.finalAmount,
      upiId: confirmedOrder.paymentMethod === 'COD' ? undefined : upiId,
    });

    return (
      <main className="max-w-[760px] mx-auto px-5 md:px-8 py-14 md:py-20">
        <div className="border border-[#E5E5E0] bg-white p-8 md:p-10">
          <div className="flex items-center gap-3 text-[#15803D] mb-4">
            <CheckCircle2 className="w-6 h-6 shrink-0" />
            <span className="text-sm font-medium">Order received</span>
          </div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#0A0A0A] mb-2">
            Thank you, {confirmedOrder.customerName}
          </h1>
          <p className="text-sm text-[#57534E] mb-8">
            Your order has been saved with status{' '}
            <strong className="text-[#0A0A0A]">{confirmedOrder.orderStatus}</strong>.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 py-6 border-y border-[#E5E5E0] mb-6 text-sm">
            <div>
              <p className="text-xs text-[#57534E]">Order ID</p>
              <p className="font-mono text-base font-semibold text-[#0A0A0A] mt-1 tabular-nums">
                {confirmedOrder.orderId}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#57534E]">Payment</p>
              <p className="text-sm font-medium text-[#0A0A0A] mt-1">
                {formatPaymentMethodLabel(confirmedOrder.paymentMethod)} ·{' '}
                {confirmedOrder.paymentStatus}
              </p>
              {confirmedOrder.upiTransactionRef && (
                <p className="text-xs font-mono text-[#57534E] mt-0.5">
                  Ref: {confirmedOrder.upiTransactionRef}
                </p>
              )}
            </div>
            <div>
              <p className="text-xs text-[#57534E]">Delivery address</p>
              <p className="text-sm text-[#0A0A0A] mt-1 leading-relaxed">
                {confirmedOrder.address}, {confirmedOrder.city}, {confirmedOrder.state}{' '}
                {confirmedOrder.pinCode}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#57534E]">Contact phone</p>
              <p className="font-mono text-sm text-[#0A0A0A] mt-1 tabular-nums">
                +91 {confirmedOrder.phone}
              </p>
            </div>
          </div>

          <div className="space-y-2 text-sm mb-8">
            <div className="flex justify-between text-[#57534E]">
              <span>Product subtotal</span>
              <span className="font-mono tabular-nums text-[#0A0A0A]">
                {formatINR(confirmedOrder.subtotal)}
              </span>
            </div>
            <div className="flex justify-between text-[#57534E]">
              <span>Shipping charge</span>
              <span className="font-mono tabular-nums text-[#0A0A0A]">
                {confirmedOrder.shippingCharge === 0
                  ? 'Free'
                  : formatINR(confirmedOrder.shippingCharge)}
              </span>
            </div>
            <div className="pt-2 border-t border-[#E5E5E0] flex justify-between text-base font-semibold text-[#0A0A0A]">
              <span>Final payable amount</span>
              <span className="font-mono tabular-nums">
                {formatINR(confirmedOrder.finalAmount)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-3">
            {(confirmedOrder.paymentMethod === 'WHATSAPP' ||
              confirmedOrder.paymentMethod === 'UPI_QR') && (
              <a
                href={waUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-6 py-3 bg-[#15803D] text-white text-sm font-medium hover:bg-[#166534] transition-colors inline-flex items-center gap-2"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Send Order on WhatsApp</span>
              </a>
            )}
            <button
              type="button"
              onClick={onTrackOrders}
              className="px-6 py-3 bg-[#0A0A0A] text-white text-sm font-medium hover:bg-neutral-800 transition-colors cursor-pointer"
            >
              Track This Order
            </button>
            <button
              type="button"
              onClick={onContinueShopping}
              className="px-6 py-3 border border-[#E5E5E0] text-[#0A0A0A] text-sm font-medium hover:border-[#0A0A0A] transition-colors cursor-pointer"
            >
              Continue Shopping
            </button>
          </div>
        </div>
      </main>
    );
  }

  if (items.length === 0) {
    return (
      <main className="max-w-[760px] mx-auto px-5 md:px-8 py-20 text-center">
        <h1 className="font-display text-2xl font-semibold text-[#0A0A0A] mb-2">
          Your bag is empty
        </h1>
        <p className="text-sm text-[#57534E] mb-6">
          Add products to your bag before checking out.
        </p>
        <button
          type="button"
          onClick={onContinueShopping}
          className="px-6 py-3 bg-[#0A0A0A] text-white text-sm font-medium hover:bg-neutral-800 transition-colors cursor-pointer"
        >
          Browse Catalog
        </button>
      </main>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setFieldErrors({});

    if (!user) {
      setErrorMsg('Please sign in with Google to securely verify and place your order.');
      return;
    }

    const effectiveMethod: PaymentMethod = codAvailable
      ? paymentMethod
      : paymentMethod === 'WHATSAPP'
      ? 'WHATSAPP'
      : 'UPI_QR';

    const parsed = checkoutCustomerSchema.safeParse({
      customerName,
      phone,
      address,
      city,
      state: stateName,
      pinCode,
      paymentMethod: effectiveMethod,
      upiTransactionRef: effectiveMethod === 'UPI_QR' ? upiTransactionRef : '',
    });

    if (!parsed.success) {
      const nextErr: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] || '');
        if (key && !nextErr[key]) nextErr[key] = issue.message;
      }
      setFieldErrors(nextErr);
      return;
    }

    setSubmitting(true);
    try {
      const verified = await verifyOrderOnServer(
        items.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
        })),
        parsed.data.paymentMethod
      );

      const saved = await createVerifiedOrderInFirestore({
        verified,
        customerId: user.uid,
        customerEmail: user.email || '',
        customerName: parsed.data.customerName,
        phone: parsed.data.phone,
        address: parsed.data.address,
        city: parsed.data.city,
        state: parsed.data.state,
        pinCode: parsed.data.pinCode,
        paymentMethod: parsed.data.paymentMethod,
        upiTransactionRef: parsed.data.upiTransactionRef,
      });

      clearCart();
      setConfirmedOrder(saved);
    } catch (err) {
      let msg = err instanceof Error ? err.message : 'Unable to place order right now.';
      try {
        const parsedErr = JSON.parse(msg) as { error?: string };
        if (parsedErr.error) msg = parsedErr.error;
      } catch {
        // Keep plain message
      }
      setErrorMsg(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="max-w-[1280px] mx-auto px-5 md:px-8 py-8 md:py-12">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm text-[#57534E] hover:text-[#0A0A0A] mb-8 transition-colors cursor-pointer"
      >
        <ArrowLeft className="w-4 h-4" />
        <span>Back to store</span>
      </button>

      <h1 className="font-display text-3xl md:text-4xl font-semibold tracking-tight text-[#0A0A0A] mb-8">
        Checkout
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        <form onSubmit={handleSubmit} className="lg:col-span-7 space-y-8" noValidate>
          {/* Customer Auth Gate */}
          <div className="border border-[#E5E5E0] bg-[#F7F7F5] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-[#0A0A0A]">
                {user ? `Signed in as ${user.email}` : 'Verify account to place order'}
              </p>
              <p className="text-xs text-[#57534E] mt-0.5">
                {user
                  ? 'Your delivery details and order history remain private to your account.'
                  : 'Required so only you can view your address, tracking ID, and order status.'}
              </p>
            </div>
            {!user && (
              <button
                type="button"
                onClick={() => signInWithGoogle()}
                className="px-4 py-2.5 bg-[#0A0A0A] text-white text-xs font-medium hover:bg-neutral-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign in with Google
              </button>
            )}
          </div>

          {/* Delivery Details */}
          <section className="space-y-4">
            <h2 className="font-display text-xl font-semibold text-[#0A0A0A]">
              Delivery Details
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="checkout-name" className="block text-xs font-medium text-[#0A0A0A] mb-1.5">
                  Full name
                </label>
                <input
                  id="checkout-name"
                  type="text"
                  autoComplete="name"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Aarav Sharma"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#E5E5E0] bg-white focus:border-[#0A0A0A]"
                />
                {fieldErrors.customerName && (
                  <p className="text-xs text-[#B91C1C] mt-1">{fieldErrors.customerName}</p>
                )}
              </div>

              <div>
                <label htmlFor="checkout-phone" className="block text-xs font-medium text-[#0A0A0A] mb-1.5">
                  Mobile number (10 digits)
                </label>
                <input
                  id="checkout-phone"
                  type="tel"
                  autoComplete="tel"
                  inputMode="numeric"
                  maxLength={10}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                  placeholder="9876543210"
                  className="w-full px-3.5 py-2.5 text-sm font-mono border border-[#E5E5E0] bg-white focus:border-[#0A0A0A]"
                />
                {fieldErrors.phone && (
                  <p className="text-xs text-[#B91C1C] mt-1">{fieldErrors.phone}</p>
                )}
              </div>
            </div>

            <div>
              <label htmlFor="checkout-address" className="block text-xs font-medium text-[#0A0A0A] mb-1.5">
                Complete delivery address
              </label>
              <textarea
                id="checkout-address"
                autoComplete="street-address"
                rows={3}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="House / flat number, building, street, landmark"
                className="w-full px-3.5 py-2.5 text-sm border border-[#E5E5E0] bg-white focus:border-[#0A0A0A] resize-none"
              />
              {fieldErrors.address && (
                <p className="text-xs text-[#B91C1C] mt-1">{fieldErrors.address}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="checkout-city" className="block text-xs font-medium text-[#0A0A0A] mb-1.5">
                  City
                </label>
                <input
                  id="checkout-city"
                  type="text"
                  autoComplete="address-level2"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="Mumbai"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#E5E5E0] bg-white focus:border-[#0A0A0A]"
                />
                {fieldErrors.city && (
                  <p className="text-xs text-[#B91C1C] mt-1">{fieldErrors.city}</p>
                )}
              </div>
              <div>
                <label htmlFor="checkout-state" className="block text-xs font-medium text-[#0A0A0A] mb-1.5">
                  State
                </label>
                <input
                  id="checkout-state"
                  type="text"
                  autoComplete="address-level1"
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  placeholder="Maharashtra"
                  className="w-full px-3.5 py-2.5 text-sm border border-[#E5E5E0] bg-white focus:border-[#0A0A0A]"
                />
                {fieldErrors.state && (
                  <p className="text-xs text-[#B91C1C] mt-1">{fieldErrors.state}</p>
                )}
              </div>
              <div>
                <label htmlFor="checkout-pin" className="block text-xs font-medium text-[#0A0A0A] mb-1.5">
                  PIN code
                </label>
                <input
                  id="checkout-pin"
                  type="text"
                  autoComplete="postal-code"
                  inputMode="numeric"
                  maxLength={6}
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="400001"
                  className="w-full px-3.5 py-2.5 text-sm font-mono border border-[#E5E5E0] bg-white focus:border-[#0A0A0A]"
                />
                {fieldErrors.pinCode && (
                  <p className="text-xs text-[#B91C1C] mt-1">{fieldErrors.pinCode}</p>
                )}
              </div>
            </div>
          </section>

          {/* Payment Method: Cash on Delivery / Direct UPI QR / WhatsApp Order */}
          <section className="space-y-4 pt-6 border-t border-[#E5E5E0]">
            <h2 className="font-display text-xl font-semibold text-[#0A0A0A]">
              Order &amp; Payment Method
            </h2>

            {!codAvailable && (
              <div className="border border-[#D97706]/40 bg-[#FFFBEB] p-3.5 text-xs text-[#92400E] leading-relaxed">
                <strong className="font-semibold">COD is unavailable currently</strong>{' '}
                for one or more products in your bag. Please choose Direct UPI QR or WhatsApp Order.
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                type="button"
                disabled={!codAvailable}
                onClick={() => setPaymentMethod('COD')}
                className={`p-4 text-left border transition-colors ${
                  !codAvailable
                    ? 'border-[#E5E5E0] bg-[#F7F7F5] opacity-60 cursor-not-allowed'
                    : paymentMethod === 'COD'
                    ? 'border-[#0A0A0A] bg-[#F7F7F5] cursor-pointer'
                    : 'border-[#E5E5E0] hover:border-[#A8A29E] cursor-pointer'
                }`}
              >
                <p className="text-sm font-semibold text-[#0A0A0A]">Cash on Delivery</p>
                <p className="text-xs text-[#57534E] mt-1">
                  {codAvailable ? 'Pay when your parcel arrives.' : 'Unavailable currently.'}
                </p>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('UPI_QR')}
                className={`p-4 text-left border transition-colors cursor-pointer ${
                  paymentMethod === 'UPI_QR'
                    ? 'border-[#0A0A0A] bg-[#F7F7F5]'
                    : 'border-[#E5E5E0] hover:border-[#A8A29E]'
                }`}
              >
                <p className="text-sm font-semibold text-[#0A0A0A]">Direct UPI QR</p>
                <p className="text-xs text-[#57534E] mt-1">
                  Scan QR with GPay, PhonePe, Paytm, or BHIM.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setPaymentMethod('WHATSAPP')}
                className={`p-4 text-left border transition-colors cursor-pointer ${
                  paymentMethod === 'WHATSAPP'
                    ? 'border-[#0A0A0A] bg-[#F7F7F5]'
                    : 'border-[#E5E5E0] hover:border-[#A8A29E]'
                }`}
              >
                <p className="text-sm font-semibold text-[#0A0A0A]">WhatsApp Order</p>
                <p className="text-xs text-[#57534E] mt-1">
                  Confirm &amp; pay directly with us on WhatsApp.
                </p>
              </button>
            </div>

            {paymentMethod === 'UPI_QR' && (
              <div className="border border-[#E5E5E0] bg-[#F7F7F5] p-5 flex flex-col sm:flex-row gap-6 items-start">
                <div className="bg-white border border-[#E5E5E0] p-3 shrink-0 self-center sm:self-start">
                  {qrDataUrl ? (
                    <img
                      src={qrDataUrl}
                      alt={`UPI QR code for ${upiId} paying ${formatINR(breakdown.finalAmount)}`}
                      className="w-40 h-40 block"
                    />
                  ) : (
                    <div className="w-40 h-40 flex items-center justify-center text-xs text-[#57534E]">
                      Generating QR…
                    </div>
                  )}
                  <p className="text-[11px] font-mono text-center text-[#57534E] mt-2 tabular-nums">
                    Scan to pay {formatINR(breakdown.finalAmount)}
                  </p>
                </div>

                <div className="flex-1 min-w-0 space-y-4 w-full">
                  <div>
                    <p className="text-xs text-[#57534E]">Direct UPI ID</p>
                    <p className="font-mono text-base font-semibold text-[#0A0A0A] mt-0.5 select-all break-all">
                      {upiId}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={copyUpiId}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-[#0A0A0A] bg-white text-xs font-medium text-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-white transition-colors cursor-pointer"
                    >
                      {copiedUpi ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copy UPI ID</span>
                        </>
                      )}
                    </button>
                    <a
                      href={upiPayLink}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-[#0A0A0A] text-white text-xs font-medium hover:bg-neutral-800 transition-colors"
                    >
                      <span>Open UPI App</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>

                  <div>
                    <label htmlFor="checkout-utr" className="block text-xs font-medium text-[#0A0A0A] mb-1.5">
                      UPI Transaction / UTR Reference Number (after paying)
                    </label>
                    <input
                      id="checkout-utr"
                      type="text"
                      value={upiTransactionRef}
                      onChange={(e) => setUpiTransactionRef(e.target.value)}
                      placeholder="12-digit UTR / reference number"
                      className="w-full px-3.5 py-2 text-sm font-mono border border-[#E5E5E0] bg-white focus:border-[#0A0A0A]"
                    />
                    {fieldErrors.upiTransactionRef && (
                      <p className="text-xs text-[#B91C1C] mt-1">
                        {fieldErrors.upiTransactionRef}
                      </p>
                    )}
                    <p className="text-xs text-[#57534E] mt-1.5 leading-relaxed">
                      Order status stays <strong>Pending Verification</strong> until your UPI transfer is confirmed.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {paymentMethod === 'WHATSAPP' && (
              <div className="border border-[#E5E5E0] bg-[#F7F7F5] p-5 space-y-2 text-xs text-[#57534E] leading-relaxed">
                <p className="text-sm font-semibold text-[#0A0A0A] flex items-center gap-2">
                  <MessageCircle className="w-4 h-4 text-[#15803D]" />
                  <span>Direct WhatsApp confirmation</span>
                </p>
                <p>
                  Click <strong>Place Order</strong> below to register your Order ID securely. On the next screen, tap <strong>Send Order on WhatsApp</strong> to share your pre-filled order with our team (+91 {whatsappNumber}) for quick confirmation and UPI/payment assistance.
                </p>
              </div>
            )}
          </section>

          {errorMsg && (
            <div className="border border-[#B91C1C]/30 bg-[#FEF2F2] p-4 text-sm text-[#B91C1C]">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-4 px-6 bg-[#0A0A0A] text-white text-sm font-medium hover:bg-neutral-800 transition-colors flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
          >
            <Lock className="w-4 h-4" />
            <span>
              {submitting
                ? 'Placing order…'
                : paymentMethod === 'WHATSAPP'
                ? `Place Order & Continue to WhatsApp · ${formatINR(breakdown.finalAmount)}`
                : `Place Order · ${formatINR(breakdown.finalAmount)}`}
            </span>
          </button>
        </form>

        {/* Sticky Order Summary */}
        <aside
          aria-labelledby="order-summary-heading"
          className="lg:col-span-5 lg:sticky lg:top-24 border border-[#E5E5E0] bg-[#F7F7F5] p-6"
        >
          <h2 id="order-summary-heading" className="font-display text-lg font-semibold text-[#0A0A0A] mb-5">
            Order Summary
          </h2>

          <ul className="divide-y divide-[#E5E5E0] mb-5">
            {items.map((item) => (
              <li key={item.productId} className="py-3.5 flex gap-3">
                <div className="w-16 h-16 bg-white shrink-0 overflow-hidden">
                  <SafeImage src={item.image} alt={item.name} fallbackLabel={item.name} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-[#0A0A0A] truncate">
                    {item.name}
                  </p>
                  {!item.allowCod && (
                    <p className="text-xs text-[#B45309] mt-0.5">Online payment only</p>
                  )}
                  <div className="flex items-center justify-between mt-2">
                    <div className="inline-flex items-center border border-[#D6D3CD] bg-white">
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                        aria-label="Decrease quantity"
                        className="w-6 h-6 flex items-center justify-center hover:bg-[#F7F7F5] cursor-pointer"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-7 text-center text-xs font-mono tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                        aria-label="Increase quantity"
                        className="w-6 h-6 flex items-center justify-center hover:bg-[#F7F7F5] cursor-pointer"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <span className="text-sm font-mono font-medium text-[#0A0A0A] tabular-nums">
                      {formatINR(item.price * item.quantity)}
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          <dl className="space-y-2.5 text-sm pt-4 border-t border-[#E5E5E0]">
            <div className="flex justify-between text-[#57534E]">
              <dt>Product subtotal</dt>
              <dd className="font-mono tabular-nums text-[#0A0A0A]">
                {formatINR(breakdown.subtotal)}
              </dd>
            </div>
            <div className="flex justify-between text-[#57534E]">
              <dt>Shipping charge</dt>
              <dd className="font-mono tabular-nums text-[#0A0A0A]">
                {breakdown.shippingCharge === 0
                  ? 'Free'
                  : formatINR(breakdown.shippingCharge)}
              </dd>
            </div>
            <div className="pt-3 border-t border-[#E5E5E0] flex justify-between text-base font-semibold text-[#0A0A0A]">
              <dt>Final payable amount</dt>
              <dd className="font-mono tabular-nums">
                {formatINR(breakdown.finalAmount)}
              </dd>
            </div>
          </dl>

          <div className="mt-5 pt-4 border-t border-[#E5E5E0] flex items-start gap-2.5 text-xs text-[#57534E]">
            <ShieldCheck className="w-4 h-4 text-[#0A0A0A] shrink-0 mt-0.5" />
            <span>
              Prices, stock levels, and total shipping charges are verified on the server before your order ID is created.
            </span>
          </div>
        </aside>
      </div>
    </main>
  );
}
