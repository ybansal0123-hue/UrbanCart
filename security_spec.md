# UrbanCart Security Specification (Payload-First TDD)

## 1. Data Invariants

1. **Product Integrity**: Only verified admins (`isAdmin()`) may create, update, or delete `/products/{productId}` documents. Active products are publicly readable; inactive products are readable only by admins.
2. **Global Shipping Configuration**: `/settings/shipping` is publicly readable so storefront estimates remain transparent. Only verified admins may modify rates, minimum billable weight, slabs, or warehouse address.
3. **Order Identity & PII Isolation**: Every order in `/orders/{orderId}` contains customer delivery PII (`customerName`, `phone`, `address`, `pinCode`, `customerEmail`). Reads (`get` and `list`) are restricted strictly to `resource.data.customerId == request.auth.uid` or verified admins (`isAdmin()`).
4. **Order Financial Integrity**: Clients creating an order MUST set `orderStatus == 'Pending Confirmation'`, `paymentStatus == 'Pending'` (COD) or `'Pending Verification'` (ONLINE), and `finalAmount == subtotal + shippingCharge`. Clients can NEVER mark an online payment as `'Verified Paid'`.
5. **Bounded Collections**: Product `images` are capped at 8 entries. Order `items` are capped at 20 entries. All strings enforce `.size()` ceilings.
6. **Temporal Integrity**: `createdAt` must equal `request.time` on creation and is immutable on update; `updatedAt` must equal `request.time` on every write.
7. **Admin Role Protection**: Clients can never self-assign entries in `/admins/{uid}`. Admin verification strictly checks `request.auth.token.email_verified == true`.

## 2. Adversarial Payloads ("Dirty Dozen")

1. **Price Tampering / Math Mismatch**: Order create with `subtotal: 100, shippingCharge: 500, finalAmount: 1` → MUST return `PERMISSION_DENIED`.
2. **Fake Online Payment Paid**: Order create with `paymentMethod: 'ONLINE', paymentStatus: 'Verified Paid'` → MUST return `PERMISSION_DENIED`.
3. **Status Shortcutting**: Order create with `orderStatus: 'Delivered'` → MUST return `PERMISSION_DENIED`.
4. **Order Owner Spoofing**: Signed-in user `alice` creates order with `customerId: 'bob'` → MUST return `PERMISSION_DENIED`.
5. **Unverified Admin Email Spoofing**: Token has `email: 'ybansal0123@gmail.com', email_verified: false` writing `/products/p1` → MUST return `PERMISSION_DENIED`.
6. **Shadow Field Injection**: Product or Order create with extra ghost field `isVerified: true` → MUST return `PERMISSION_DENIED`.
7. **Non-Admin Product Edit**: Customer attempts `updateDoc('/products/p1', { price: 1 })` → MUST return `PERMISSION_DENIED`.
8. **Non-Admin Shipping Override**: Customer attempts `updateDoc('/settings/shipping', { ratePerKg: 0 })` → MUST return `PERMISSION_DENIED`.
9. **PII Blanket Read**: Customer `alice` attempts `getDoc('/orders/UC-20261226-ABCD')` belonging to `bob` → MUST return `PERMISSION_DENIED`.
10. **Query Scraping**: Customer `alice` attempts unfiltered `list` on `/orders` without `where('customerId', '==', alice.uid)` → MUST return `PERMISSION_DENIED`.
11. **ID Poisoning**: Document create with 1500-char ID or invalid characters `../admin` → MUST return `PERMISSION_DENIED`.
12. **Self-Assigned Admin Privilege**: Customer attempts `setDoc('/admins/' + uid, { uid, role: 'admin' })` → MUST return `PERMISSION_DENIED`.

## 3. Verification Matrix

All 12 payloads are directly blocked by the validation helpers (`isValidId`, `isValidProduct`, `isValidShippingSettings`, `isValidOrder`, `isValidAdminRecord`) and tiered RBAC gates in `firestore.rules`.
