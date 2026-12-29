import * as crypto from 'crypto';
import * as admin from 'firebase-admin';
import { onCall, HttpsError } from 'firebase-functions/v2/https';

admin.initializeApp();

const DATABASE_ID = 'ai-studio-b14e4d3d-b3ca-4c25-b807-a8e3f5ba872a';
const db = admin.firestore();
db.settings({ databaseId: DATABASE_ID });

const ADMIN_EMAIL = 'ybansal0123@gmail.com';
const PHONE_RE = /^[6-9][0-9]{9}$/;
const PIN_RE = /^[0-9]{6}$/;

interface OrderItemInput {
  productId: string;
  quantity: number;
}

function generateOrderId(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `UC-${y}${m}${d}-${suffix}`;
}

async function assertAdmin(auth: { uid: string; token: Record<string, unknown> } | undefined) {
  if (!auth) {
    throw new HttpsError('unauthenticated', 'Authentication required.');
  }
  if (auth.token.email_verified !== true) {
    throw new HttpsError('permission-denied', 'Verified email required.');
  }
  if (auth.token.email === ADMIN_EMAIL) return;
  const snap = await db.collection('admins').doc(auth.uid).get();
  if (!snap.exists) {
    throw new HttpsError('permission-denied', 'Admin privileges required.');
  }
}

/**
 * Atomic server-side order creation with dynamic combined-parcel shipping calculation.
 */
export const validateAndCreateOrder = onCall(async (request) => {
  const auth = request.auth;
  if (!auth || auth.token.email_verified !== true) {
    throw new HttpsError('unauthenticated', 'Verified Google sign-in is required.');
  }

  const data = (request.data || {}) as {
    items?: OrderItemInput[];
    customerName?: string;
    phone?: string;
    address?: string;
    city?: string;
    state?: string;
    pinCode?: string;
    paymentMethod?: 'COD' | 'UPI_QR' | 'WHATSAPP';
    upiTransactionRef?: string;
  };

  const items = Array.isArray(data.items) ? data.items : [];
  if (items.length < 1 || items.length > 20) {
    throw new HttpsError('invalid-argument', 'Cart must contain between 1 and 20 items.');
  }

  const customerName = String(data.customerName || '').trim();
  const phone = String(data.phone || '').trim();
  const address = String(data.address || '').trim();
  const city = String(data.city || '').trim();
  const state = String(data.state || '').trim();
  const pinCode = String(data.pinCode || '').trim();
  const paymentMethod: 'COD' | 'UPI_QR' | 'WHATSAPP' =
    data.paymentMethod === 'UPI_QR' || data.paymentMethod === 'WHATSAPP'
      ? data.paymentMethod
      : 'COD';
  const upiTransactionRef = String(data.upiTransactionRef || '').trim().slice(0, 64);

  if (customerName.length < 2 || !PHONE_RE.test(phone) || address.length < 8 || !PIN_RE.test(pinCode)) {
    throw new HttpsError('invalid-argument', 'Invalid customer delivery details.');
  }

  const orderId = generateOrderId();

  const savedOrder = await db.runTransaction(async (tx) => {
    const settingsSnap = await tx.get(db.collection('settings').doc('shipping'));
    const settings = settingsSnap.data() || {};
    const ratePerKg = Number(settings.ratePerKg ?? 80);
    const minBillableGrams = Math.max(100, Number(settings.minBillableWeightGrams ?? 1000));
    const slabGrams = Math.max(100, Number(settings.slabIncrementGrams ?? 500));
    const freeThreshold = Math.max(0, Number(settings.freeShippingThreshold ?? 0));

    let subtotal = 0;
    let totalWeightGrams = 0;
    let highestOverrideRate = 0;
    const verifiedItems: Record<string, unknown>[] = [];
    const stockUpdates: { ref: FirebaseFirestore.DocumentReference; nextStock: number }[] = [];

    for (const line of items) {
      const qty = Math.floor(Number(line.quantity));
      if (!line.productId || qty < 1 || qty > 50) {
        throw new HttpsError('invalid-argument', 'Invalid item quantity.');
      }

      const prodRef = db.collection('products').doc(line.productId);
      const prodSnap = await tx.get(prodRef);
      if (!prodSnap.exists) {
        throw new HttpsError('not-found', `Product ${line.productId} not found.`);
      }
      const p = prodSnap.data() || {};
      if (p.status !== 'active') {
        throw new HttpsError('failed-precondition', `${String(p.name)} is unavailable.`);
      }
      const stock = Number(p.stock ?? 0);
      if (stock < qty) {
        throw new HttpsError('failed-precondition', `Insufficient stock for ${String(p.name)}.`);
      }
      if (paymentMethod === 'COD' && p.allowCod === false) {
        throw new HttpsError(
          'failed-precondition',
          `Cash on Delivery is unavailable for ${String(p.name)}. Please choose Online Payment (UPI).`
        );
      }

      const price = Math.round(Number(p.price ?? 0));
      const weightGrams = Math.round(Number(p.weightGrams ?? 0));
      const override = Number(p.shippingRatePerKgOverride ?? 0);
      if (override > highestOverrideRate) highestOverrideRate = override;

      subtotal += price * qty;
      totalWeightGrams += weightGrams * qty;

      verifiedItems.push({
        productId: prodSnap.id,
        name: String(p.name || ''),
        image: Array.isArray(p.images) && typeof p.images[0] === 'string' ? p.images[0] : '',
        price,
        weightGrams,
        quantity: qty,
        lineTotal: price * qty,
        lineWeightGrams: weightGrams * qty,
      });

      stockUpdates.push({ ref: prodRef, nextStock: stock - qty });
    }

    let billableWeightGrams = minBillableGrams;
    if (totalWeightGrams > minBillableGrams) {
      const slabs = Math.ceil((totalWeightGrams - minBillableGrams) / slabGrams);
      billableWeightGrams = minBillableGrams + slabs * slabGrams;
    }

    const effectiveRate = highestOverrideRate > 0 ? highestOverrideRate : ratePerKg;
    const rawShipping = Math.round((billableWeightGrams / 1000) * effectiveRate);
    const shippingCharge = freeThreshold > 0 && subtotal >= freeThreshold ? 0 : rawShipping;
    const finalAmount = subtotal + shippingCharge;

    const orderDoc = {
      orderId,
      customerId: auth.uid,
      customerEmail: String(auth.token.email || ''),
      customerName,
      phone,
      address,
      city,
      state,
      pinCode,
      items: verifiedItems,
      subtotal,
      totalWeightGrams,
      billableWeightGrams,
      shippingRatePerKg: effectiveRate,
      shippingCharge,
      shippingOverrideReason: '',
      finalAmount,
      paymentMethod,
      paymentStatus: paymentMethod === 'COD' ? 'Pending' : 'Pending Verification',
      upiTransactionRef: paymentMethod === 'UPI_QR' ? upiTransactionRef : '',
      orderStatus: 'Pending Confirmation',
      trackingCourier: '',
      trackingNumber: '',
      trackingUrl: '',
      adminNotes: '',
      createdAt: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    };

    for (const s of stockUpdates) {
      tx.update(s.ref, {
        stock: s.nextStock,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });
    }
    tx.set(db.collection('orders').doc(orderId), orderDoc);
    return orderDoc;
  });

  return { orderId: savedOrder.orderId, finalAmount: savedOrder.finalAmount };
});

/**
 * Admin-only order workflow update endpoint.
 */
export const updateOrderStatus = onCall(async (request) => {
  await assertAdmin(request.auth);
  const { orderId, orderStatus, trackingCourier, trackingNumber, trackingUrl } =
    (request.data || {}) as {
      orderId?: string;
      orderStatus?: string;
      trackingCourier?: string;
      trackingNumber?: string;
      trackingUrl?: string;
    };

  if (!orderId || !orderStatus) {
    throw new HttpsError('invalid-argument', 'orderId and orderStatus are required.');
  }

  await db.collection('orders').doc(orderId).update({
    orderStatus,
    trackingCourier: String(trackingCourier || ''),
    trackingNumber: String(trackingNumber || ''),
    trackingUrl: String(trackingUrl || ''),
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  });

  return { ok: true };
});
