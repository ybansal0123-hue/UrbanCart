import React, { useMemo, useState } from 'react';
import { ArrowLeft, Minus, Plus, Truck } from 'lucide-react';
import {
  calculateShipmentShipping,
  formatINR,
  type Product,
  type ShippingSettings,
} from '../../shared/shipping';
import { useCart } from '../context/CartContext';
import { SafeImage } from './SafeImage';

interface ProductDetailViewProps {
  product: Product;
  shippingSettings: ShippingSettings;
  onBack: () => void;
  onBuyNow: () => void;
}

export function ProductDetailView({
  product,
  shippingSettings,
  onBack,
  onBuyNow,
}: ProductDetailViewProps) {
  const { addItem } = useCart();
  const [selectedImg, setSelectedImg] = useState(0);
  const [quantity, setQuantity] = useState(1);

  const safeImages = product.images.length > 0 ? product.images : [''];
  const currentImage = safeImages[Math.min(selectedImg, safeImages.length - 1)];

  const shippingPreview = useMemo(
    () =>
      calculateShipmentShipping(
        [
          {
            price: product.price,
            weightGrams: product.weightGrams,
            quantity,
            shippingRatePerKgOverride: product.shippingRatePerKgOverride,
          },
        ],
        shippingSettings
      ),
    [product, quantity, shippingSettings]
  );

  const codAllowed = product.allowCod !== false;

  return (
    <main className="max-w-[1280px] mx-auto px-5 md:px-8 py-8 md:py-12">
      <nav aria-label="Breadcrumb" className="mb-8">
        <ol className="flex flex-wrap items-center gap-2 text-sm text-[#57534E]">
          <li>
            <a
              href="#/catalog"
              onClick={(e) => {
                e.preventDefault();
                onBack();
              }}
              className="inline-flex items-center gap-2 hover:text-[#0A0A0A] transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Catalog</span>
            </a>
          </li>
          <li aria-hidden="true" className="text-[#A8A29E]">/</li>
          <li>
            <span>{product.category}</span>
          </li>
          <li aria-hidden="true" className="text-[#A8A29E]">/</li>
          <li aria-current="page" className="text-[#0A0A0A] font-medium truncate max-w-[24ch] sm:max-w-[40ch]">
            {product.name}
          </li>
        </ol>
      </nav>

      <article
        aria-labelledby="pdp-product-title"
        className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start"
      >
        {/* Sticky gallery column */}
        <div className="lg:col-span-7 lg:sticky lg:top-24 space-y-4">
          <figure className="aspect-[4/3] w-full bg-[#F5F5F3] overflow-hidden">
            <SafeImage
              src={currentImage}
              alt={`${product.name} image ${selectedImg + 1}`}
              fallbackLabel={product.name}
              className="w-full h-full object-cover"
              loading="eager"
            />
            <figcaption className="sr-only">
              {product.name} — {product.category}
            </figcaption>
          </figure>

          {safeImages.length > 1 && (
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-3" role="group" aria-label="Product image gallery">
              {safeImages.map((img, idx) => (
                <button
                  key={`${img}-${idx}`}
                  type="button"
                  onClick={() => setSelectedImg(idx)}
                  aria-label={`View product image ${idx + 1}`}
                  aria-pressed={idx === selectedImg}
                  className={`aspect-square bg-[#F5F5F3] overflow-hidden border transition-colors cursor-pointer ${
                    idx === selectedImg
                      ? 'border-[#0A0A0A]'
                      : 'border-transparent hover:border-[#A8A29E]'
                  }`}
                >
                  <SafeImage src={img} alt="" fallbackLabel="" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Contiguous purchase module */}
        <div className="lg:col-span-5 lg:sticky lg:top-24">
          <p className="text-xs font-medium text-[#57534E] mb-2">
            {product.category} ·{' '}
            {product.stock > 0 ? `${product.stock} in stock` : 'Out of stock'}
          </p>
          <h1
            id="pdp-product-title"
            className="font-display text-3xl md:text-4xl font-semibold tracking-tight text-[#0A0A0A] mb-3"
          >
            {product.name}
          </h1>

          <div className="flex items-baseline gap-3 pb-6 border-b border-[#E5E5E0]">
            <span className="font-mono text-2xl font-semibold text-[#0A0A0A] tabular-nums">
              {formatINR(product.price)}
            </span>
          </div>

          <p className="text-sm md:text-[15px] text-[#57534E] leading-relaxed py-6 border-b border-[#E5E5E0]">
            {product.description}
          </p>

          {/* Payment Availability Notice */}
          <div className="py-5 border-b border-[#E5E5E0] text-sm">
            {codAllowed ? (
              <p className="text-[#0A0A0A]">
                Payment options:{' '}
                <span className="text-[#57534E]">
                  Cash on Delivery, Direct UPI QR &amp; WhatsApp Order
                </span>
              </p>
            ) : (
              <div
                role="note"
                className="border border-[#D97706]/30 bg-[#FFFBEB] p-3.5 text-xs text-[#92400E]"
              >
                <strong className="font-semibold">Cash on Delivery is unavailable currently</strong>{' '}
                for this product. Please complete checkout using Direct UPI QR or WhatsApp Order.
              </div>
            )}
          </div>

          {/* Clean Order Summary (NO weight, NO per-kg rate) */}
          <section
            aria-label="Order estimate"
            className="py-6 border-b border-[#E5E5E0] text-sm"
          >
            <div className="flex items-center gap-2 font-medium text-[#0A0A0A] mb-3">
              <Truck className="w-4 h-4 stroke-[1.75]" aria-hidden="true" />
              <span>Order estimate ({quantity} unit{quantity > 1 ? 's' : ''})</span>
            </div>
            <dl className="space-y-2.5">
              <div className="flex justify-between text-[#57534E]">
                <dt>Product subtotal</dt>
                <dd className="font-mono tabular-nums text-[#0A0A0A]">
                  {formatINR(shippingPreview.subtotal)}
                </dd>
              </div>
              <div className="flex justify-between text-[#57534E]">
                <dt>Shipping charge</dt>
                <dd className="font-mono tabular-nums text-[#0A0A0A]">
                  {shippingPreview.shippingCharge === 0
                    ? 'Free'
                    : formatINR(shippingPreview.shippingCharge)}
                </dd>
              </div>
              <div className="pt-2 border-t border-[#EFEFEA] flex justify-between font-semibold text-[#0A0A0A]">
                <dt>Estimated total</dt>
                <dd className="font-mono tabular-nums" aria-live="polite">
                  {formatINR(shippingPreview.finalAmount)}
                </dd>
              </div>
            </dl>
          </section>

          {/* Quantity & Actions */}
          <div className="pt-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-[#0A0A0A]">Quantity</span>
              <div className="inline-flex items-center border border-[#E5E5E0]">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="w-10 h-10 flex items-center justify-center hover:bg-[#F7F7F5] transition-colors cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-12 text-center font-mono text-sm font-medium tabular-nums">
                  {quantity}
                </span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() =>
                    setQuantity((q) => Math.min(Math.max(1, product.stock), q + 1))
                  }
                  className="w-10 h-10 flex items-center justify-center hover:bg-[#F7F7F5] transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                disabled={product.stock <= 0}
                onClick={() => addItem(product, quantity, true)}
                className="py-3.5 px-5 border border-[#0A0A0A] text-[#0A0A0A] text-sm font-medium hover:bg-[#F7F7F5] transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Add to Bag
              </button>
              <button
                type="button"
                disabled={product.stock <= 0}
                onClick={() => {
                  addItem(product, quantity, false);
                  onBuyNow();
                }}
                className="py-3.5 px-5 bg-[#0A0A0A] text-white text-sm font-medium hover:bg-neutral-800 transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Buy Now
              </button>
            </div>
          </div>
        </div>
      </article>
    </main>
  );
}
