import type { ProductCategory } from '../../shared/shipping';

export interface SeedProductTemplate {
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
}

export const STARTER_CATALOG: SeedProductTemplate[] = [
  {
    id: 'kora-anc-headphones',
    name: 'Kora Studio Wireless Headphones',
    description:
      'CNC-machined anodized aluminum earcups paired with memory lambskin cushions and hybrid active noise cancellation. Delivers up to 38 hours of balanced studio playback with USB-C fast charging and multi-device pairing.',
    category: 'Audio',
    images: [
      '/src/assets/images/product_headphones_black_1798309753761.jpg',
      '/src/assets/images/hero_urbancart_lifestyle_1798309752234.jpg',
    ],
    price: 8990,
    weightGrams: 340,
    shippingRatePerKgOverride: 0,
    stock: 28,
    status: 'active',
    featured: true,
    allowCod: true,
  },
  {
    id: 'atelier-field-watch',
    name: 'Atelier 38mm Steel Timepiece',
    description:
      'Brushed 316L stainless steel case featuring a clean matte alabaster dial, sapphire crystal glass, and supple vegetable-tanned black leather strap. Water-resistant to 5 ATM with precision Japanese quartz movement.',
    category: 'Timepieces',
    images: [
      '/src/assets/images/product_watch_minimal_1798309752864.jpg',
      '/src/assets/images/hero_urbancart_lifestyle_1798309752234.jpg',
    ],
    price: 6490,
    weightGrams: 190,
    shippingRatePerKgOverride: 0,
    stock: 19,
    status: 'active',
    featured: true,
    allowCod: true,
  },
  {
    id: 'nord-commuter-pack',
    name: 'Nord Weatherproof Commuter Pack',
    description:
      'Structured 22L everyday backpack cut from recycled matte technical canvas with sealed YKK AquaGuard zippers. Includes a suspended 16-inch laptop sleeve, internal cable organizer, and magnetic quick-access pocket.',
    category: 'Carry',
    images: [
      '/src/assets/images/product_backpack_charcoal_1798309754017.jpg',
      '/src/assets/images/hero_urbancart_lifestyle_1798309752234.jpg',
    ],
    price: 4990,
    weightGrams: 920,
    shippingRatePerKgOverride: 0,
    stock: 34,
    status: 'active',
    featured: true,
    allowCod: true,
  },
  {
    id: 'lumen-brass-desk-lamp',
    name: 'Lumen Articulated Desk Lamp',
    description:
      'Counterbalanced architectural task lamp crafted in matte obsidian powder-coated steel and brushed solid brass pivots. Warm 3000K high-CRI diffused LED module with stepless rotary dimming on the weighted base.',
    category: 'Home & Lighting',
    images: [
      '/src/assets/images/product_lamp_ceramic_1798309754818.jpg',
      '/src/assets/images/hero_urbancart_lifestyle_1798309752234.jpg',
    ],
    price: 5490,
    weightGrams: 1450,
    shippingRatePerKgOverride: 0,
    stock: 16,
    status: 'active',
    featured: false,
    allowCod: true,
  },
  {
    id: 'monolith-flask-set',
    name: 'Monolith Insulated Flask & Tumbler',
    description:
      'Double-wall vacuum-insulated 750ml matte obsidian stainless flask paired with a ceramic-lined 240ml stone espresso tumbler. Keeps beverages cold for 24 hours or hot for 12 hours without condensation.',
    category: 'Drinkware',
    images: [
      '/src/assets/images/product_bottle_titanium_1798309754028.jpg',
      '/src/assets/images/hero_urbancart_lifestyle_1798309752234.jpg',
    ],
    price: 2790,
    weightGrams: 680,
    shippingRatePerKgOverride: 0,
    stock: 42,
    status: 'active',
    featured: false,
    allowCod: true,
  },
  {
    id: 'urbancart-complete-edit',
    name: 'Essential Workspace & Travel Set',
    description:
      'Our signature four-piece UrbanCart curation uniting the Kora Headphones, Atelier Timepiece, Nord Commuter Pack, and sculptural ceramic desk lamp. Ships together in one consolidated protective parcel to save on weight-based shipping.',
    category: 'Sets',
    images: [
      '/src/assets/images/hero_urbancart_lifestyle_1798309752234.jpg',
      '/src/assets/images/product_backpack_charcoal_1798309754017.jpg',
      '/src/assets/images/product_headphones_black_1798309753761.jpg',
    ],
    price: 21990,
    weightGrams: 2650,
    shippingRatePerKgOverride: 0,
    stock: 8,
    status: 'active',
    featured: true,
    allowCod: true,
  },
];
