import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';
import {
  DEFAULT_SHIPPING_SETTINGS,
  type OrderLineItem,
  type OrderRecord,
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
  type Product,
  type ProductSource,
  type ShippingBreakdown,
  type ShippingSettings,
} from '../../shared/shipping';
import { db, handleFirestoreError, OperationType, storage } from './firebase';
import { STARTER_CATALOG } from './seedData';

export async function fetchActiveProducts(): Promise<Product[]> {
  const path = 'products';
  try {
    const q = query(
      collection(db, path),
      where('status', '==', 'active'),
      limit(60)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const raw = d.data() as Omit<Product, 'id'>;
      return { id: d.id, ...raw, allowCod: raw.allowCod !== false };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllProductsAdmin(): Promise<Product[]> {
  const path = 'products';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const raw = d.data() as Omit<Product, 'id'>;
      return { id: d.id, ...raw, allowCod: raw.allowCod !== false };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchProductById(productId: string): Promise<Product | null> {
  const path = `products/${productId}`;
  try {
    const snap = await getDoc(doc(db, 'products', productId));
    if (!snap.exists()) return null;
    const raw = snap.data() as Omit<Product, 'id'>;
    return { id: snap.id, ...raw, allowCod: raw.allowCod !== false };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveProduct(
  productId: string,
  payload: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  const path = `products/${productId}`;
  try {
    const docRef = doc(db, 'products', productId);
    if (isNew) {
      await setDoc(docRef, {
        id: productId,
        name: payload.name.trim(),
        description: payload.description.trim(),
        category: payload.category,
        images: payload.images.slice(0, 8),
        price: Math.round(payload.price),
        weightGrams: Math.round(payload.weightGrams),
        shippingRatePerKgOverride: Math.round(payload.shippingRatePerKgOverride),
        stock: Math.round(payload.stock),
        status: payload.status,
        featured: Boolean(payload.featured),
        allowCod: Boolean(payload.allowCod),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(docRef, {
        name: payload.name.trim(),
        description: payload.description.trim(),
        category: payload.category,
        images: payload.images.slice(0, 8),
        price: Math.round(payload.price),
        weightGrams: Math.round(payload.weightGrams),
        shippingRatePerKgOverride: Math.round(payload.shippingRatePerKgOverride),
        stock: Math.round(payload.stock),
        status: payload.status,
        featured: Boolean(payload.featured),
        allowCod: Boolean(payload.allowCod),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function toggleProductStatus(
  productId: string,
  nextStatus: 'active' | 'inactive'
): Promise<void> {
  const path = `products/${productId}`;
  try {
    await updateDoc(doc(db, 'products', productId), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function removeProduct(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
    try {
      await deleteDoc(doc(db, 'productSources', productId));
    } catch {
      // Ignore if no private source record exists
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchAllProductSourcesAdmin(): Promise<Record<string, ProductSource>> {
  const path = 'productSources';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    const map: Record<string, ProductSource> = {};
    for (const d of snap.docs) {
      map[d.id] = d.data() as ProductSource;
    }
    return map;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveProductSourceAdmin(
  productId: string,
  actualItemName: string,
  sourceNote: string
): Promise<void> {
  const path = `productSources/${productId}`;
  try {
    await setDoc(doc(db, 'productSources', productId), {
      productId,
      actualItemName: actualItemName.trim(),
      sourceNote: sourceNote.trim(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchShippingSettings(): Promise<ShippingSettings> {
  const path = 'settings/shipping';
  try {
    const snap = await getDoc(doc(db, 'settings', 'shipping'));
    if (!snap.exists()) return { ...DEFAULT_SHIPPING_SETTINGS };
    const data = snap.data() as Partial<ShippingSettings>;
    return {
      ratePerKg: Number(data.ratePerKg ?? DEFAULT_SHIPPING_SETTINGS.ratePerKg),
      minBillableWeightGrams: Number(
        data.minBillableWeightGrams ?? DEFAULT_SHIPPING_SETTINGS.minBillableWeightGrams
      ),
      slabIncrementGrams: Number(
        data.slabIncrementGrams ?? DEFAULT_SHIPPING_SETTINGS.slabIncrementGrams
      ),
      freeShippingThreshold: Number(
        data.freeShippingThreshold ?? DEFAULT_SHIPPING_SETTINGS.freeShippingThreshold
      ),
      warehouseName: String(data.warehouseName ?? DEFAULT_SHIPPING_SETTINGS.warehouseName),
      warehouseAddress: String(
        data.warehouseAddress ?? DEFAULT_SHIPPING_SETTINGS.warehouseAddress
      ),
      warehouseCity: String(data.warehouseCity ?? DEFAULT_SHIPPING_SETTINGS.warehouseCity),
      warehouseState: String(data.warehouseState ?? DEFAULT_SHIPPING_SETTINGS.warehouseState),
      warehousePin: String(data.warehousePin ?? DEFAULT_SHIPPING_SETTINGS.warehousePin),
      onlinePaymentConfigured: Boolean(data.onlinePaymentConfigured ?? true),
      upiId:
        typeof data.upiId === 'string' && data.upiId.trim()
          ? data.upiId.trim()
          : DEFAULT_SHIPPING_SETTINGS.upiId,
      whatsappNumber:
        typeof data.whatsappNumber === 'string' && data.whatsappNumber.trim()
          ? data.whatsappNumber.trim()
          : DEFAULT_SHIPPING_SETTINGS.whatsappNumber,
      updatedAt: data.updatedAt,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveShippingSettings(
  settings: Omit<ShippingSettings, 'updatedAt'>
): Promise<void> {
  const path = 'settings/shipping';
  try {
    await setDoc(doc(db, 'settings', 'shipping'), {
      ratePerKg: Math.round(settings.ratePerKg),
      minBillableWeightGrams: Math.round(settings.minBillableWeightGrams),
      slabIncrementGrams: Math.round(settings.slabIncrementGrams),
      freeShippingThreshold: Math.round(settings.freeShippingThreshold),
      warehouseName: settings.warehouseName.trim(),
      warehouseAddress: settings.warehouseAddress.trim(),
      warehouseCity: settings.warehouseCity.trim(),
      warehouseState: settings.warehouseState.trim(),
      warehousePin: settings.warehousePin.trim(),
      onlinePaymentConfigured: Boolean(settings.onlinePaymentConfigured),
      upiId: settings.upiId.trim(),
      whatsappNumber: settings.whatsappNumber.trim(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function seedStarterCatalogAndSettings(): Promise<number> {
  const path = 'products';
  try {
    const batch = writeBatch(db);
    for (const item of STARTER_CATALOG) {
      const refDoc = doc(db, 'products', item.id);
      batch.set(refDoc, {
        ...item,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const settingsRef = doc(db, 'settings', 'shipping');
    batch.set(settingsRef, {
      ...DEFAULT_SHIPPING_SETTINGS,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return STARTER_CATALOG.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function uploadProductImage(
  productId: string,
  file: File,
  onProgress?: (pct: number) => void
): Promise<string> {
  const allowed = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/avif'];
  if (!allowed.includes(file.type)) {
    throw new Error('Only JPG, PNG, WebP, or AVIF images are allowed.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Each image must be smaller than 5 MB.');
  }

  const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
  const storageRef = ref(storage, `products/${productId}/${Date.now()}_${cleanName}`);
  const uploadTask = uploadBytesResumable(storageRef, file, { contentType: file.type });

  return new Promise((resolve, reject) => {
    uploadTask.on(
      'state_changed',
      (snapshot) => {
        const pct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
        onProgress?.(pct);
      },
      (err) => {
        reject(
          new Error(
            err.code === 'storage/unauthorized'
              ? 'Storage upload blocked. Ensure Firebase Storage rules are deployed and you are signed in as admin.'
              : err.message || 'Unable to upload image to Firebase Storage.'
          )
        );
      },
      async () => {
        try {
          const url = await getDownloadURL(uploadTask.snapshot.ref);
          resolve(url);
        } catch (err) {
          reject(err);
        }
      }
    );
  });
}

export interface VerifyOrderServerResponse {
  orderId: string;
  items: OrderLineItem[];
  breakdown: ShippingBreakdown;
  shippingSettings: ShippingSettings;
  verificationDigest: string;
}

export async function verifyOrderOnServer(
  items: { productId: string; quantity: number }[],
  paymentMethod?: PaymentMethod
): Promise<VerifyOrderServerResponse> {
  const res = await fetch('/api/orders/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ items, paymentMethod }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error || 'Could not validate order details with the server.');
  }
  return data as VerifyOrderServerResponse;
}

export async function createVerifiedOrderInFirestore(params: {
  verified: VerifyOrderServerResponse;
  customerId: string;
  customerEmail: string;
  customerName: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pinCode: string;
  paymentMethod: PaymentMethod;
  upiTransactionRef?: string;
}): Promise<OrderRecord> {
  const { verified, paymentMethod } = params;
  const orderId = verified.orderId;
  const path = `orders/${orderId}`;
  const paymentStatus: PaymentStatus =
    paymentMethod === 'COD' ? 'Pending' : 'Pending Verification';

  const record = {
    orderId,
    customerId: params.customerId,
    customerEmail: params.customerEmail,
    customerName: params.customerName.trim(),
    phone: params.phone.trim(),
    address: params.address.trim(),
    city: params.city.trim(),
    state: params.state.trim(),
    pinCode: params.pinCode.trim(),
    items: verified.items,
    subtotal: verified.breakdown.subtotal,
    totalWeightGrams: verified.breakdown.totalWeightGrams,
    billableWeightGrams: verified.breakdown.billableWeightGrams,
    shippingRatePerKg: verified.breakdown.effectiveRatePerKg,
    shippingCharge: verified.breakdown.shippingCharge,
    shippingOverrideReason: '',
    finalAmount: verified.breakdown.finalAmount,
    paymentMethod,
    paymentStatus,
    upiTransactionRef: paymentMethod === 'UPI_QR' ? (params.upiTransactionRef || '').trim() : '',
    orderStatus: 'Pending Confirmation' as OrderStatus,
    trackingCourier: '',
    trackingNumber: '',
    trackingUrl: '',
    adminNotes: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'orders', orderId), record);
    return record as OrderRecord;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchCustomerOrders(customerId: string): Promise<OrderRecord[]> {
  const path = 'orders';
  try {
    const q = query(
      collection(db, path),
      where('customerId', '==', customerId),
      orderBy('createdAt', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as OrderRecord);
  } catch (error) {
    // Fallback without orderBy if composite index isn't created yet
    try {
      const qFallback = query(
        collection(db, path),
        where('customerId', '==', customerId),
        limit(50)
      );
      const snap = await getDocs(qFallback);
      const items = snap.docs.map((d) => d.data() as OrderRecord);
      return items.sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
    } catch (inner) {
      handleFirestoreError(inner, OperationType.LIST, path);
    }
  }
}

export async function cancelCustomerOrder(orderId: string): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      orderStatus: 'Cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchAllOrdersAdmin(): Promise<OrderRecord[]> {
  const path = 'orders';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => d.data() as OrderRecord);
    return items.sort((a, b) => getMillis(b.createdAt) - getMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateOrderAdmin(
  orderId: string,
  updates: {
    orderStatus: OrderStatus;
    paymentStatus: PaymentStatus;
    trackingCourier: string;
    trackingNumber: string;
    trackingUrl: string;
    shippingCharge: number;
    shippingOverrideReason: string;
    finalAmount: number;
    adminNotes: string;
  }
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      orderStatus: updates.orderStatus,
      paymentStatus: updates.paymentStatus,
      trackingCourier: updates.trackingCourier.trim(),
      trackingNumber: updates.trackingNumber.trim(),
      trackingUrl: updates.trackingUrl.trim(),
      shippingCharge: Math.round(updates.shippingCharge),
      shippingOverrideReason: updates.shippingOverrideReason.trim(),
      finalAmount: Math.round(updates.finalAmount),
      adminNotes: updates.adminNotes.trim(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function getMillis(ts: unknown): number {
  if (!ts) return 0;
  if (typeof ts === 'number') return ts;
  if (typeof ts === 'string') return Date.parse(ts) || 0;
  if (typeof ts === 'object' && ts !== null && 'toMillis' in ts && typeof (ts as { toMillis: () => number }).toMillis === 'function') {
    return (ts as { toMillis: () => number }).toMillis();
  }
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return Number((ts as { seconds: number }).seconds) * 1000;
  }
  return 0;
}

export function formatOrderDate(ts: unknown): string {
  const ms = getMillis(ts);
  if (!ms) return 'Just now';
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(ms));
}
