import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { createServer as createViteServer } from 'vite';
import {
  DEFAULT_SHIPPING_SETTINGS,
  DEFAULT_UPI_ID,
  DEFAULT_WHATSAPP_NUMBER,
  calculateShipmentShipping,
  verifyOrderRequestSchema,
  type OrderLineItem,
  type Product,
  type ShippingSettings,
} from './shared/shipping.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const SIGNING_SECRET =
  process.env.ORDER_SIGNING_SECRET || crypto.randomBytes(32).toString('hex');

interface FirebaseConfig {
  projectId: string;
  firestoreDatabaseId: string;
  apiKey: string;
}

function loadFirebaseConfig(): FirebaseConfig | null {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(configPath)) return null;
    const raw = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
    if (!raw?.projectId || !raw?.firestoreDatabaseId) return null;
    return {
      projectId: String(raw.projectId),
      firestoreDatabaseId: String(raw.firestoreDatabaseId),
      apiKey: String(raw.apiKey || ''),
    };
  } catch {
    return null;
  }
}

// Parse Firestore REST API Value format into native JS primitives
function parseFirestoreValue(value: Record<string, unknown> | undefined): unknown {
  if (!value) return undefined;
  if ('stringValue' in value) return value.stringValue;
  if ('integerValue' in value) return Number(value.integerValue);
  if ('doubleValue' in value) return Number(value.doubleValue);
  if ('booleanValue' in value) return Boolean(value.booleanValue);
  if ('timestampValue' in value) return value.timestampValue;
  if ('nullValue' in value) return null;
  if ('arrayValue' in value) {
    const arr = value.arrayValue as { values?: Record<string, unknown>[] };
    return (arr.values || []).map((v) => parseFirestoreValue(v));
  }
  if ('mapValue' in value) {
    const map = value.mapValue as { fields?: Record<string, Record<string, unknown>> };
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(map.fields || {})) {
      out[k] = parseFirestoreValue(v);
    }
    return out;
  }
  return undefined;
}

function parseFirestoreDoc(doc: { name?: string; fields?: Record<string, Record<string, unknown>> }): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(doc.fields || {})) {
    out[k] = parseFirestoreValue(v);
  }
  return out;
}

async function fetchPublicDoc(
  cfg: FirebaseConfig,
  collectionPath: string,
  docId: string
): Promise<Record<string, unknown> | null> {
  const safeCollection = encodeURIComponent(collectionPath);
  const safeDocId = encodeURIComponent(docId);
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    cfg.projectId
  )}/databases/${encodeURIComponent(
    cfg.firestoreDatabaseId
  )}/documents/${safeCollection}/${safeDocId}`;
  const res = await fetch(url);
  if (res.status === 404) return null;
  if (!res.ok) {
    throw new Error(`Failed reading ${collectionPath}/${docId}: HTTP ${res.status}`);
  }
  const data = (await res.json()) as { fields?: Record<string, Record<string, unknown>> };
  return parseFirestoreDoc(data);
}

function generateOrderId(): string {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `UC-${y}${m}${d}-${suffix}`;
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  // Direct UPI QR & WhatsApp payment configuration endpoint
  app.get('/api/payments/status', async (_req, res) => {
    const cfg = loadFirebaseConfig();
    let upiId = DEFAULT_UPI_ID;
    let whatsappNumber = DEFAULT_WHATSAPP_NUMBER;
    if (cfg) {
      try {
        const rawSettings = await fetchPublicDoc(cfg, 'settings', 'shipping');
        if (rawSettings?.upiId && typeof rawSettings.upiId === 'string') {
          upiId = rawSettings.upiId;
        }
        if (rawSettings?.whatsappNumber && typeof rawSettings.whatsappNumber === 'string') {
          whatsappNumber = rawSettings.whatsappNumber;
        }
      } catch {
        // Fallback to defaults
      }
    }
    res.json({
      upiId,
      whatsappNumber,
      methods: ['COD', 'UPI_QR', 'WHATSAPP'],
    });
  });

  // Authoritative server-side order recalculation & validation against Firestore catalog
  app.post('/api/orders/verify', async (req, res) => {
    const parsed = verifyOrderRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: 'Invalid order items payload.',
        details: parsed.error.flatten(),
      });
      return;
    }

    const cfg = loadFirebaseConfig();
    if (!cfg) {
      res.status(503).json({
        error: 'Firebase configuration is unavailable on the server.',
      });
      return;
    }

    try {
      // Load live global shipping settings from Firestore (fallback to defaults if not seeded yet)
      const rawSettings = await fetchPublicDoc(cfg, 'settings', 'shipping');
      const shippingSettings: ShippingSettings = rawSettings
        ? {
            ratePerKg: Number(rawSettings.ratePerKg ?? DEFAULT_SHIPPING_SETTINGS.ratePerKg),
            minBillableWeightGrams: Number(
              rawSettings.minBillableWeightGrams ??
                DEFAULT_SHIPPING_SETTINGS.minBillableWeightGrams
            ),
            slabIncrementGrams: Number(
              rawSettings.slabIncrementGrams ?? DEFAULT_SHIPPING_SETTINGS.slabIncrementGrams
            ),
            freeShippingThreshold: Number(
              rawSettings.freeShippingThreshold ??
                DEFAULT_SHIPPING_SETTINGS.freeShippingThreshold
            ),
            warehouseName: String(
              rawSettings.warehouseName ?? DEFAULT_SHIPPING_SETTINGS.warehouseName
            ),
            warehouseAddress: String(
              rawSettings.warehouseAddress ?? DEFAULT_SHIPPING_SETTINGS.warehouseAddress
            ),
            warehouseCity: String(
              rawSettings.warehouseCity ?? DEFAULT_SHIPPING_SETTINGS.warehouseCity
            ),
            warehouseState: String(
              rawSettings.warehouseState ?? DEFAULT_SHIPPING_SETTINGS.warehouseState
            ),
            warehousePin: String(
              rawSettings.warehousePin ?? DEFAULT_SHIPPING_SETTINGS.warehousePin
            ),
            onlinePaymentConfigured: true,
            upiId:
              typeof rawSettings.upiId === 'string' && rawSettings.upiId.trim()
                ? rawSettings.upiId.trim()
                : DEFAULT_UPI_ID,
            whatsappNumber:
              typeof rawSettings.whatsappNumber === 'string' &&
              rawSettings.whatsappNumber.trim()
                ? rawSettings.whatsappNumber.trim()
                : DEFAULT_WHATSAPP_NUMBER,
          }
        : {
            ...DEFAULT_SHIPPING_SETTINGS,
            onlinePaymentConfigured: true,
            upiId: DEFAULT_UPI_ID,
            whatsappNumber: DEFAULT_WHATSAPP_NUMBER,
          };

      const verifiedItems: OrderLineItem[] = [];
      let allAllowCod = true;
      const shippingInputs: {
        price: number;
        weightGrams: number;
        quantity: number;
        shippingRatePerKgOverride: number;
      }[] = [];

      // Fetch each product directly from Firestore to prevent client price/weight tampering
      for (const requested of parsed.data.items) {
        const rawProduct = await fetchPublicDoc(cfg, 'products', requested.productId);
        if (!rawProduct) {
          res.status(404).json({
            error: `Product "${requested.productId}" is unavailable or no longer exists.`,
          });
          return;
        }
        const product = rawProduct as unknown as Product;
        if (product.status !== 'active') {
          res.status(409).json({
            error: `"${product.name}" is currently unavailable for purchase.`,
          });
          return;
        }
        if (product.stock < requested.quantity) {
          res.status(409).json({
            error: `Only ${product.stock} unit(s) of "${product.name}" left in stock.`,
          });
          return;
        }

        const unitPrice = Math.round(Number(product.price));
        const unitWeight = Math.round(Number(product.weightGrams));
        const images = Array.isArray(product.images) ? product.images : [];
        const itemAllowsCod = product.allowCod !== false;
        if (!itemAllowsCod) {
          allAllowCod = false;
        }

        verifiedItems.push({
          productId: String(product.id || requested.productId),
          name: String(product.name),
          image: typeof images[0] === 'string' ? images[0] : '',
          price: unitPrice,
          weightGrams: unitWeight,
          quantity: requested.quantity,
          lineTotal: unitPrice * requested.quantity,
          lineWeightGrams: unitWeight * requested.quantity,
        });

        shippingInputs.push({
          price: unitPrice,
          weightGrams: unitWeight,
          quantity: requested.quantity,
          shippingRatePerKgOverride: Number(product.shippingRatePerKgOverride) || 0,
        });
      }

      if (parsed.data.paymentMethod === 'COD' && !allAllowCod) {
        res.status(409).json({
          error:
            'Cash on Delivery is unavailable currently for one or more items in your order. Please pay via Direct UPI QR or WhatsApp Order.',
        });
        return;
      }

      const breakdown = calculateShipmentShipping(shippingInputs, shippingSettings);
      const orderId = generateOrderId();

      const signaturePayload = JSON.stringify({
        orderId,
        subtotal: breakdown.subtotal,
        totalWeightGrams: breakdown.totalWeightGrams,
        shippingCharge: breakdown.shippingCharge,
        finalAmount: breakdown.finalAmount,
      });
      const verificationDigest = crypto
        .createHmac('sha256', SIGNING_SECRET)
        .update(signaturePayload)
        .digest('hex');

      res.json({
        orderId,
        items: verifiedItems,
        breakdown,
        shippingSettings,
        allAllowCod,
        verificationDigest,
      });
    } catch (err) {
      console.error('Order verification error:', err);
      res.status(502).json({
        error: 'Unable to verify product prices with the catalog right now. Please try again.',
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`UrbanCart server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start UrbanCart server:', err);
  process.exit(1);
});
