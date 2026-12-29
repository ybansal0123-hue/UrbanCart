import React, { useCallback, useEffect, useState } from 'react';
import type { Product } from '../shared/shipping';
import { AuthProvider } from './context/AuthContext';
import { CartProvider, useCart } from './context/CartContext';
import { AdminDashboard } from './components/AdminDashboard';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutView } from './components/CheckoutView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Header, type AppRoute } from './components/Header';
import { OrderTrackingView } from './components/OrderTrackingView';
import { ProductDetailView } from './components/ProductDetailView';
import { StorefrontHome } from './components/StorefrontHome';
import {
  fetchActiveProducts,
  fetchProductById,
  fetchShippingSettings,
} from './lib/storefrontService';
import {
  DEFAULT_DESCRIPTION,
  DEFAULT_OG_IMAGE_PATH,
  DEFAULT_TITLE,
  SITE_NAME,
  applyPageSeo,
  buildCatalogJsonLd,
  buildProductJsonLd,
  buildProductUrl,
} from './lib/seo';

function parseRouteFromHash(): { route: AppRoute; productId: string | null } {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (hash === 'admin') return { route: 'admin', productId: null };
  if (hash === 'checkout') return { route: 'checkout', productId: null };
  if (hash === 'orders') return { route: 'orders', productId: null };
  if (hash.startsWith('product/')) {
    const id = hash.slice('product/'.length).trim();
    if (id) return { route: 'product', productId: id };
  }
  return { route: 'home', productId: null };
}

function UrbanCartShell() {
  const { shippingSettings, setShippingSettings } = useCart();
  const [route, setRoute] = useState<AppRoute>(() => parseRouteFromHash().route);
  const [activeProductId, setActiveProductId] = useState<string | null>(
    () => parseRouteFromHash().productId
  );
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setCatalogError(null);
    try {
      const [items, settings] = await Promise.all([
        fetchActiveProducts(),
        fetchShippingSettings(),
      ]);
      setProducts(items);
      setShippingSettings(settings);
    } catch (err) {
      let msg = err instanceof Error ? err.message : 'Unable to reach storefront catalog.';
      try {
        const j = JSON.parse(msg) as { error?: string };
        if (j.error) msg = j.error;
      } catch {
        // plain error
      }
      setCatalogError(msg);
    } finally {
      setLoading(false);
    }
  }, [setShippingSettings]);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  useEffect(() => {
    const onHashChange = () => {
      const parsed = parseRouteFromHash();
      setRoute(parsed.route);
      setActiveProductId(parsed.productId);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (route !== 'product' || !activeProductId) return;
    const match = products.find((p) => p.id === activeProductId);
    if (match) {
      setSelectedProduct(match);
      return;
    }
    let cancelled = false;
    fetchProductById(activeProductId)
      .then((item) => {
        if (!cancelled) setSelectedProduct(item);
      })
      .catch(() => {
        if (!cancelled) setSelectedProduct(null);
      });
    return () => {
      cancelled = true;
    };
  }, [route, activeProductId, products]);

  useEffect(() => {
    const origin = window.location.origin;

    if (route === 'home') {
      applyPageSeo({
        title: DEFAULT_TITLE,
        description: DEFAULT_DESCRIPTION,
        canonicalUrl: `${origin}${window.location.pathname}`,
        ogType: 'website',
        ogImage: DEFAULT_OG_IMAGE_PATH,
        robots: 'index, follow',
        jsonLd: products.length > 0 ? buildCatalogJsonLd(products, origin) : null,
      });
      return;
    }

    if (route === 'product') {
      if (selectedProduct) {
        applyPageSeo({
          title: `${selectedProduct.name} – ${SITE_NAME}`,
          description:
            selectedProduct.description ||
            `Buy ${selectedProduct.name} in ${selectedProduct.category} at ${SITE_NAME}.`,
          canonicalUrl: buildProductUrl(selectedProduct.id, origin),
          ogType: 'product',
          ogImage: selectedProduct.images[0] || DEFAULT_OG_IMAGE_PATH,
          robots: 'index, follow',
          jsonLd: buildProductJsonLd(selectedProduct, origin, true),
        });
      } else if (!loading) {
        applyPageSeo({
          title: `Product Not Found – ${SITE_NAME}`,
          description: 'This product may be inactive or no longer available on UrbanCart.',
          canonicalUrl: `${origin}${window.location.pathname}`,
          robots: 'noindex, follow',
          jsonLd: null,
        });
      }
      return;
    }

    if (route === 'checkout') {
      applyPageSeo({
        title: `Checkout – ${SITE_NAME}`,
        description: 'Complete your UrbanCart order securely using Cash on Delivery, Direct UPI QR, or WhatsApp.',
        canonicalUrl: `${origin}${window.location.pathname}#/checkout`,
        robots: 'noindex, nofollow',
        jsonLd: null,
      });
      return;
    }

    if (route === 'orders') {
      applyPageSeo({
        title: `Track Your Orders – ${SITE_NAME}`,
        description: 'Check real-time fulfillment status and tracking details for your UrbanCart orders.',
        canonicalUrl: `${origin}${window.location.pathname}#/orders`,
        robots: 'noindex, nofollow',
        jsonLd: null,
      });
      return;
    }

    if (route === 'admin') {
      applyPageSeo({
        title: `Admin Dashboard – ${SITE_NAME}`,
        description: 'Manage UrbanCart products, shipping settings, and customer orders.',
        canonicalUrl: `${origin}${window.location.pathname}#/admin`,
        robots: 'noindex, nofollow',
        jsonLd: null,
      });
    }
  }, [route, selectedProduct, products, loading]);

  const navigate = (nextRoute: AppRoute, sectionId?: string) => {
    setRoute(nextRoute);
    if (nextRoute === 'home') {
      window.location.hash = '/';
      if (sectionId) {
        window.setTimeout(() => {
          document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth' });
        }, 60);
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } else if (nextRoute === 'checkout') {
      window.location.hash = '/checkout';
      window.scrollTo({ top: 0 });
    } else if (nextRoute === 'orders') {
      window.location.hash = '/orders';
      window.scrollTo({ top: 0 });
    } else if (nextRoute === 'admin') {
      window.location.hash = '/admin';
      window.scrollTo({ top: 0 });
    }
  };

  const openProduct = (product: Product) => {
    setSelectedProduct(product);
    setActiveProductId(product.id);
    setRoute('product');
    window.location.hash = `/product/${product.id}`;
    window.scrollTo({ top: 0 });
  };

  if (route === 'admin') {
    return (
      <AdminDashboard
        onExitToStore={() => navigate('home')}
        onCatalogUpdated={() => {
          void loadCatalog();
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <Header activeRoute={route} onNavigate={navigate} />

      <div className="flex-1">
        {route === 'home' && (
          <StorefrontHome
            products={products}
            loading={loading}
            error={catalogError}
            shippingSettings={shippingSettings}
            onSelectProduct={openProduct}
            onOpenAdmin={() => navigate('admin')}
            onNavigateOrders={() => navigate('orders')}
          />
        )}

        {route === 'product' && selectedProduct && (
          <ProductDetailView
            product={selectedProduct}
            shippingSettings={shippingSettings}
            onBack={() => navigate('home', 'catalog')}
            onBuyNow={() => navigate('checkout')}
          />
        )}

        {route === 'product' && !selectedProduct && !loading && (
          <main className="max-w-[760px] mx-auto px-5 py-20 text-center">
            <h1 className="font-display text-2xl font-semibold text-[#0A0A0A] mb-2">
              Product not found
            </h1>
            <p className="text-sm text-[#57534E] mb-6">
              This item may be inactive or no longer available.
            </p>
            <button
              type="button"
              onClick={() => navigate('home', 'catalog')}
              className="px-6 py-3 bg-[#0A0A0A] text-white text-sm font-medium cursor-pointer"
            >
              Return to Catalog
            </button>
          </main>
        )}

        {route === 'checkout' && (
          <CheckoutView
            onBack={() => navigate('home', 'catalog')}
            onTrackOrders={() => navigate('orders')}
            onContinueShopping={() => navigate('home', 'catalog')}
          />
        )}

        {route === 'orders' && <OrderTrackingView />}
      </div>

      <CartDrawer onCheckout={() => navigate('checkout')} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <CartProvider>
          <UrbanCartShell />
        </CartProvider>
      </AuthProvider>
    </ErrorBoundary>
  );
}
