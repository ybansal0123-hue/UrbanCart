# UrbanCart — Firebase Setup & Deployment Guide

## Project Details
- **Firebase Project ID**: `ascendant-potential-1drm3`
- **Firestore Database ID**: `ai-studio-b14e4d3d-b3ca-4c25-b807-a8e3f5ba872a`
- **Admin Bootstrap Email**: `ybansal0123@gmail.com`

## 1. Enable Firebase Services
1. Open the [Firebase Console](https://console.firebase.google.com/project/ascendant-potential-1drm3).
2. **Authentication**: Google Sign-In is enabled automatically.
3. **Firestore Database**: Already provisioned and secured with `firestore.rules`.
4. **Firebase Storage**: Open **Build → Storage → Get started** to initialize your bucket (`ascendant-potential-1drm3.firebasestorage.app`), then deploy `storage.rules` below so admins can upload multiple product photos directly.

## 2. Initialize Starter Catalog (Optional)
1. Sign in with `ybansal0123@gmail.com` via the Profile menu, then open **Admin**.
2. Click **Seed Starter Catalog** to populate the 6 curated products and default shipping settings (`₹80/kg`, `1 kg` minimum billable weight, `500 g` slab rounding, UPI ID `9557159074@ptsbi`, WhatsApp `9557159074`).

## 3. Payment & Supplier Fulfillment
- **Cash on Delivery (COD)**: Available per product (toggle **Allow COD & Online** or **Online Payment Only** when editing a product).
- **Direct UPI QR**: Generates a scannable UPI QR code for the exact payable amount to your configured UPI ID (`9557159074@ptsbi`) and collects an optional UTR reference. Orders stay `Pending Verification` until you verify receipt and mark them paid in Admin.
- **WhatsApp Order**: Records the verified order in Firestore and opens a pre-filled WhatsApp message to your configured WhatsApp number (`9557159074`, editable in Admin → Shipping & Payments).
- **Private Source Item Names**: Actual supplier item names and links are saved exclusively in the admin-only `/productSources/{productId}` collection, completely hidden from customers and public API responses.

## 4. Deploy Rules, Functions & Hosting
```bash
npm install -g firebase-tools
firebase login
firebase use ascendant-potential-1drm3

# Build frontend and Cloud Functions
npm run build
cd functions && npm install && npm run build && cd ..

# Deploy Hosting, Firestore Rules, Storage Rules, and Cloud Functions
firebase deploy --only hosting,firestore:rules,storage,functions
```
