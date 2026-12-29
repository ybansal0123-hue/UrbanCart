import type { Product } from '../../shared/shipping';

export const SITE_NAME = 'UrbanCart';
export const DEFAULT_TITLE = 'UrbanCart – Modern Everyday Essentials Online Store';
export const DEFAULT_DESCRIPTION =
  'Shop curated audio, carry, lighting, and daily essentials at UrbanCart. Fast pan-India delivery with easy UPI QR, WhatsApp, and COD checkout.';
export const DEFAULT_OG_IMAGE_PATH =
  '/src/assets/images/hero_urbancart_lifestyle_1798309752234.jpg';

const DYNAMIC_LDJSON_ID = 'urbancart-dynamic-ldjson';

export interface PageSeoInput {
  title: string;
  description: string;
  canonicalUrl?: string;
  ogType?: 'website' | 'product';
  ogImage?: string;
  robots?: string;
  jsonLd?: Record<string, unknown> | null;
}

export function truncateForMeta(text: string, maxLength = 158): string {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return DEFAULT_DESCRIPTION;
  if (cleaned.length <= maxLength) return cleaned;
  const sliced = cleaned.slice(0, maxLength - 1);
  const lastSpace = sliced.lastIndexOf(' ');
  const safeSlice = lastSpace > 80 ? sliced.slice(0, lastSpace) : sliced;
  return `${safeSlice.replace(/[.,;:!?-]+$/, '')}…`;
}

export function toAbsoluteUrl(rawUrl: string | undefined, origin: string): string {
  if (!rawUrl) return `${origin}${DEFAULT_OG_IMAGE_PATH}`;
  if (/^https?:\/\//i.test(rawUrl)) return rawUrl;
  const normalized = rawUrl.startsWith('/') ? rawUrl : `/${rawUrl}`;
  return `${origin}${normalized}`;
}

export function buildProductUrl(productId: string, origin: string): string {
  return `${origin}/#/product/${encodeURIComponent(productId)}`;
}

/**
 * Generates Schema.org Product JSON-LD strictly using customer-facing fields.
 * Never includes weight, per-kg shipping rates, or private admin source data.
 */
export function buildProductJsonLd(
  product: Product,
  origin: string,
  includeContext = true
): Record<string, unknown> {
  const productUrl = buildProductUrl(product.id, origin);
  const images =
    product.images && product.images.length > 0
      ? product.images.filter(Boolean).map((img) => toAbsoluteUrl(img, origin))
      : [toAbsoluteUrl(DEFAULT_OG_IMAGE_PATH, origin)];

  const data: Record<string, unknown> = {
    '@type': 'Product',
    name: product.name,
    description: truncateForMeta(product.description, 320),
    sku: product.id,
    category: product.category,
    image: images,
    url: productUrl,
    brand: {
      '@type': 'Brand',
      name: SITE_NAME,
    },
    offers: {
      '@type': 'Offer',
      url: productUrl,
      priceCurrency: 'INR',
      price: String(Math.max(0, Math.round(product.price))),
      availability:
        product.stock > 0
          ? 'https://schema.org/InStock'
          : 'https://schema.org/OutOfStock',
      itemCondition: 'https://schema.org/NewCondition',
      seller: {
        '@type': 'Organization',
        name: SITE_NAME,
      },
    },
  };

  if (includeContext) {
    return {
      '@context': 'https://schema.org',
      ...data,
    };
  }
  return data;
}

/**
 * Generates Schema.org ItemList JSON-LD containing Product structured data
 * for every active product in the storefront catalog.
 */
export function buildCatalogJsonLd(
  products: Product[],
  origin: string
): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: `${SITE_NAME} Product Catalog`,
    numberOfItems: products.length,
    itemListElement: products.map((product, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      item: buildProductJsonLd(product, origin, false),
    })),
  };
}

function upsertMetaTag(
  attribute: 'name' | 'property',
  key: string,
  content: string
): void {
  const selector = `meta[${attribute}="${key}"]`;
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attribute, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonicalLink(href: string): void {
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', href);
}

export function applyPageSeo({
  title,
  description,
  canonicalUrl,
  ogType = 'website',
  ogImage,
  robots = 'index, follow',
  jsonLd,
}: PageSeoInput): void {
  if (typeof document === 'undefined' || typeof window === 'undefined') return;

  const origin = window.location.origin;
  const resolvedCanonical =
    canonicalUrl || `${origin}${window.location.pathname}`;
  const resolvedImage = toAbsoluteUrl(ogImage, origin);
  const safeDescription = truncateForMeta(description, 158);

  document.title = title;

  upsertMetaTag('name', 'description', safeDescription);
  upsertMetaTag('name', 'robots', robots);

  upsertMetaTag('property', 'og:type', ogType);
  upsertMetaTag('property', 'og:site_name', SITE_NAME);
  upsertMetaTag('property', 'og:title', title);
  upsertMetaTag('property', 'og:description', safeDescription);
  upsertMetaTag('property', 'og:url', resolvedCanonical);
  upsertMetaTag('property', 'og:image', resolvedImage);

  upsertMetaTag('name', 'twitter:card', 'summary_large_image');
  upsertMetaTag('name', 'twitter:title', title);
  upsertMetaTag('name', 'twitter:description', safeDescription);
  upsertMetaTag('name', 'twitter:image', resolvedImage);

  upsertCanonicalLink(resolvedCanonical);

  const existingScript = document.getElementById(DYNAMIC_LDJSON_ID);
  if (jsonLd) {
    const script = existingScript || document.createElement('script');
    script.id = DYNAMIC_LDJSON_ID;
    script.setAttribute('type', 'application/ld+json');
    script.textContent = JSON.stringify(jsonLd);
    if (!existingScript) {
      document.head.appendChild(script);
    }
  } else if (existingScript) {
    existingScript.remove();
  }
}
