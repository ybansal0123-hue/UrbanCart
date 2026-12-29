import { z } from 'zod';

export const ADMIN_BOOTSTRAP_EMAIL = 'ybansal0123@gmail.com';
export const DEFAULT_UPI_ID = '9557159074@ptsbi';
export const DEFAULT_WHATSAPP_NUMBER = '9557159074';

export const PRODUCT_CATEGORIES = [
  'Audio',
  'Carry',
  'Home & Lighting',
  'Timepieces',
  'Drinkware',
  'Sets',
] as const;

export type ProductCategory = string;

export const ORDER_STATUSES = [
  'Pending Confirmation',
  'Confirmed',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_METHODS = ['COD', 'UPI_QR', 'WHATSAPP'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number] | 'ONLINE';

export function formatPaymentMethodLabel(method: PaymentMethod): string {
  if (method === 'COD') return 'Cash on Delivery';
  if (method === 'WHATSAPP') return 'WhatsApp Order';
  return 'Direct UPI QR';
}

export const PAYMENT_STATUSES = [
  'Pending',
  'Pending Verification',
  'Verified Paid',
  'Failed',
  'Refunded',
] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const MAX_LINE_ITEMS = 20;
export const MAX_PRODUCT_IMAGES = 8;

export const ID_PATTERN = /^[a-zA-Z0-9_\-]+$/;
export const ORDER_ID_PATTERN = /^UC-[0-9]{8}-[A-Z0-9]{4,8}$/;
export const PHONE_PATTERN = /^[6-9][0-9]{9}$/;
export const PIN_PATTERN = /^[0-9]{6}$/;

export interface Product {
  id: string;
  name: string;
  description: string;
  category: ProductCategory;
  images: string[];
  price: number;
  weightGrams: number;
  shippingRatePerKgOverride: number;
  stock: number;
  status: 'active' | 'inactive';
  featured: boolean;
  allowCod: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ShippingSettings {
  ratePerKg: number;
  minBillableWeightGrams: number;
  slabIncrementGrams: number;
  freeShippingThreshold: number;
  warehouseName: string;
  warehouseAddress: string;
  warehouseCity: string;
  warehouseState: string;
  warehousePin: string;
  onlinePaymentConfigured: boolean;
  upiId: string;
  whatsappNumber: string;
  updatedAt?: unknown;
}

export interface ProductSource {
  productId: string;
  actualItemName: string;
  sourceNote: string;
  updatedAt?: unknown;
}

export const DEFAULT_SHIPPING_SETTINGS: ShippingSettings = {
  ratePerKg: 80,
  minBillableWeightGrams: 1000,
  slabIncrementGrams: 500,
  freeShippingThreshold: 0,
  warehouseName: 'UrbanCart Central Fulfillment Hub',
  warehouseAddress: 'Plot 14, Sector 18 Industrial Corridor, Gurugram',
  warehouseCity: 'Gurugram',
  warehouseState: 'Haryana',
  warehousePin: '122015',
  onlinePaymentConfigured: true,
  upiId: DEFAULT_UPI_ID,
  whatsappNumber: DEFAULT_WHATSAPP_NUMBER,
};

export interface OrderLineItem {
  productId: string;
  name: string;
  image: string;
  price: number;
  weightGrams: number;
  quantity: number;
  lineTotal: number;
  lineWeightGrams: number;
}

export interface OrderRecord {
  orderId: string;
  customerId: string;
  customerEmail: string;
  customerName: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pinCode: string;
  items: OrderLineItem[];
  subtotal: number;
  totalWeightGrams: number;
  billableWeightGrams: number;
  shippingRatePerKg: number;
  shippingCharge: number;
  shippingOverrideReason: string;
  finalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  upiTransactionRef: string;
  orderStatus: OrderStatus;
  trackingCourier: string;
  trackingNumber: string;
  trackingUrl: string;
  adminNotes: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ShippingCalculationInputItem {
  price: number;
  weightGrams: number;
  quantity: number;
  shippingRatePerKgOverride?: number;
}

export interface ShippingBreakdown {
  subtotal: number;
  totalWeightGrams: number;
  minBillableWeightGrams: number;
  slabIncrementGrams: number;
  billableWeightGrams: number;
  billableWeightKg: number;
  effectiveRatePerKg: number;
  usedProductOverrideRate: boolean;
  freeShippingApplied: boolean;
  shippingCharge: number;
  finalAmount: number;
  slabAppliedLabel: string;
}

/**
 * Computes transparent dynamic shipping once per combined parcel.
 * - Sums total weight across all items and quantities.
 * - Applies minimum billable weight (default 1,000 g = 1 KG).
 * - Rounds excess weight up to the configured slab increment (default 500 g).
 * - Uses the highest configured per-product rate override if present, otherwise global rate/KG.
 * - Applies free shipping threshold if configured (> 0) and subtotal qualifies.
 */
export function calculateShipmentShipping(
  items: ShippingCalculationInputItem[],
  settings: Pick<
    ShippingSettings,
    'ratePerKg' | 'minBillableWeightGrams' | 'slabIncrementGrams' | 'freeShippingThreshold'
  >
): ShippingBreakdown {
  const safeRate = Math.max(0, Number(settings.ratePerKg) || 0);
  const safeMinGrams = Math.max(100, Number(settings.minBillableWeightGrams) || 1000);
  const safeSlabGrams = Math.max(100, Number(settings.slabIncrementGrams) || 500);
  const safeFreeThreshold = Math.max(0, Number(settings.freeShippingThreshold) || 0);

  let subtotal = 0;
  let totalWeightGrams = 0;
  let highestOverrideRate = 0;

  for (const item of items) {
    const qty = Math.max(0, Math.floor(Number(item.quantity) || 0));
    if (qty <= 0) continue;
    const price = Math.max(0, Number(item.price) || 0);
    const weight = Math.max(0, Number(item.weightGrams) || 0);
    subtotal += price * qty;
    totalWeightGrams += weight * qty;
    const override = Number(item.shippingRatePerKgOverride) || 0;
    if (override > highestOverrideRate) {
      highestOverrideRate = override;
    }
  }

  subtotal = Math.round(subtotal);
  totalWeightGrams = Math.round(totalWeightGrams);

  if (totalWeightGrams <= 0) {
    return {
      subtotal,
      totalWeightGrams: 0,
      minBillableWeightGrams: safeMinGrams,
      slabIncrementGrams: safeSlabGrams,
      billableWeightGrams: 0,
      billableWeightKg: 0,
      effectiveRatePerKg: safeRate,
      usedProductOverrideRate: false,
      freeShippingApplied: false,
      shippingCharge: 0,
      finalAmount: subtotal,
      slabAppliedLabel: 'No items in parcel',
    };
  }

  const effectiveRatePerKg = highestOverrideRate > 0 ? highestOverrideRate : safeRate;
  const usedProductOverrideRate = highestOverrideRate > 0;

  let billableWeightGrams = safeMinGrams;
  let slabAppliedLabel = `Minimum ${formatWeight(safeMinGrams)} slab applied`;

  if (totalWeightGrams > safeMinGrams) {
    const excess = totalWeightGrams - safeMinGrams;
    const slabs = Math.ceil(excess / safeSlabGrams);
    billableWeightGrams = safeMinGrams + slabs * safeSlabGrams;
    slabAppliedLabel =
      totalWeightGrams === billableWeightGrams
        ? `Exact ${formatWeight(billableWeightGrams)} weight slab`
        : `Rounded up to ${formatWeight(billableWeightGrams)} (${formatWeight(safeSlabGrams)} slab)`;
  }

  const billableWeightKg = Number((billableWeightGrams / 1000).toFixed(3));
  const rawShipping = Math.round((billableWeightGrams / 1000) * effectiveRatePerKg);
  const freeShippingApplied = safeFreeThreshold > 0 && subtotal >= safeFreeThreshold;
  const shippingCharge = freeShippingApplied ? 0 : rawShipping;

  if (freeShippingApplied) {
    slabAppliedLabel = `Free shipping applied (order above ₹${safeFreeThreshold.toLocaleString('en-IN')})`;
  }

  return {
    subtotal,
    totalWeightGrams,
    minBillableWeightGrams: safeMinGrams,
    slabIncrementGrams: safeSlabGrams,
    billableWeightGrams,
    billableWeightKg,
    effectiveRatePerKg,
    usedProductOverrideRate,
    freeShippingApplied,
    shippingCharge,
    finalAmount: subtotal + shippingCharge,
    slabAppliedLabel,
  };
}

export function formatWeight(grams: number): string {
  if (!Number.isFinite(grams) || grams <= 0) return '0 g';
  if (grams >= 1000) {
    const kg = grams / 1000;
    return Number.isInteger(kg) ? `${kg} kg` : `${kg.toFixed(2).replace(/0$/, '')} kg`;
  }
  return `${Math.round(grams)} g`;
}

export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return `₹${safe.toLocaleString('en-IN')}`;
}

export function isSafeImageUrl(url: string): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (trimmed.length > 1000) return false;
  if (trimmed.startsWith('/src/assets/')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isSafeTrackingUrl(url: string): boolean {
  if (!url || url.trim() === '') return true;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const checkoutCustomerSchema = z.object({
  customerName: z.string().trim().min(2, 'Enter your full name').max(120),
  phone: z.string().trim().regex(PHONE_PATTERN, 'Enter a valid 10-digit Indian mobile number'),
  address: z.string().trim().min(8, 'Enter your complete delivery address').max(300),
  city: z.string().trim().min(2, 'Enter city').max(80),
  state: z.string().trim().min(2, 'Enter state').max(80),
  pinCode: z.string().trim().regex(PIN_PATTERN, 'Enter a valid 6-digit PIN code'),
  paymentMethod: z.enum(PAYMENT_METHODS),
  upiTransactionRef: z
    .string()
    .trim()
    .max(64)
    .refine(
      (v) => v === '' || /^[a-zA-Z0-9_\-\/]{6,64}$/.test(v),
      'Enter a valid UPI / UTR reference number (6–64 characters)'
    ),
});

export const verifyOrderRequestSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().trim().min(1).max(128).regex(ID_PATTERN),
        quantity: z.number().int().min(1).max(50),
      })
    )
    .min(1)
    .max(MAX_LINE_ITEMS),
  paymentMethod: z.enum(PAYMENT_METHODS).optional(),
});

export const productFormSchema = z.object({
  name: z.string().trim().min(2, 'Product name is required').max(120),
  description: z.string().trim().min(5, 'Add a concise product description').max(2000),
  category: z
    .string()
    .trim()
    .min(2, 'Select or enter a category name')
    .max(50, 'Category name must be 50 characters or fewer'),
  images: z
    .array(z.string().trim().min(1).max(1000).refine(isSafeImageUrl, 'Invalid image URL'))
    .min(1, 'Upload or add at least one product image')
    .max(MAX_PRODUCT_IMAGES),
  price: z.number().min(1, 'Price must be at least ₹1').max(10000000),
  weightGrams: z.number().min(1, 'Weight must be at least 1 g').max(50000),
  shippingRatePerKgOverride: z.number().min(0).max(100000),
  stock: z.number().int().min(0).max(100000),
  status: z.enum(['active', 'inactive']),
  featured: z.boolean(),
  allowCod: z.boolean(),
});

export const shippingSettingsSchema = z.object({
  ratePerKg: z.number().min(0).max(100000),
  minBillableWeightGrams: z.number().min(100).max(50000),
  slabIncrementGrams: z.number().min(100).max(10000),
  freeShippingThreshold: z.number().min(0).max(10000000),
  warehouseName: z.string().trim().min(2).max(120),
  warehouseAddress: z.string().trim().min(5).max(300),
  warehouseCity: z.string().trim().min(2).max(80),
  warehouseState: z.string().trim().min(2).max(80),
  warehousePin: z.string().trim().regex(PIN_PATTERN, 'Enter a valid 6-digit PIN code'),
  onlinePaymentConfigured: z.boolean(),
  upiId: z
    .string()
    .trim()
    .min(3, 'Enter a valid UPI ID')
    .max(100)
    .refine((v) => v.includes('@'), 'Enter a valid UPI ID (e.g. name@bank)'),
  whatsappNumber: z
    .string()
    .trim()
    .regex(PHONE_PATTERN, 'Enter a valid 10-digit WhatsApp number'),
});

export function buildWhatsAppOrderUrl(params: {
  whatsappNumber: string;
  orderId: string;
  customerName: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pinCode: string;
  items: { name: string; quantity: number; lineTotal: number }[];
  subtotal: number;
  shippingCharge: number;
  finalAmount: number;
  upiId?: string;
}): string {
  const digits = (params.whatsappNumber || DEFAULT_WHATSAPP_NUMBER).replace(/\D/g, '');
  const fullNumber = digits.length === 10 ? `91${digits}` : digits;
  const itemLines = params.items
    .map((item) => `• ${item.name} × ${item.quantity} (${formatINR(item.lineTotal)})`)
    .join('\n');
  const message = [
    `Hello UrbanCart, I placed an order!`,
    ``,
    `Order ID: ${params.orderId}`,
    `Name: ${params.customerName}`,
    `Phone: ${params.phone}`,
    `Address: ${params.address}, ${params.city}, ${params.state} - ${params.pinCode}`,
    ``,
    `Items:`,
    itemLines,
    ``,
    `Subtotal: ${formatINR(params.subtotal)}`,
    `Shipping: ${params.shippingCharge === 0 ? 'Free' : formatINR(params.shippingCharge)}`,
    `Total Payable: ${formatINR(params.finalAmount)}`,
    params.upiId ? `UPI ID: ${params.upiId}` : '',
    ``,
    `Please share payment/confirmation details.`,
  ]
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n');

  return `https://wa.me/${fullNumber}?text=${encodeURIComponent(message)}`;
}
