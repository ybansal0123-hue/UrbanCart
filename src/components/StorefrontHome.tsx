import React, { useMemo, useState } from 'react';
import { ArrowRight, Plus, Search } from 'lucide-react';
import { formatINR, type Product, type ShippingSettings } from '../../shared/shipping';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { SafeImage } from './SafeImage';

interface StorefrontHomeProps {
  products: Product[];
  loading: boolean;
  error: string | null;
  shippingSettings: ShippingSettings;
  onSelectProduct: (product: Product) => void;
  onOpenAdmin: () => void;
  onNavigateOrders: () => void;
}

type SortOption = 'featured' | 'latest' | 'price-asc' | 'price-desc';

export function StorefrontHome({
  products,
  loading,
  error,
  shippingSettings,
  onSelectProduct,
  onOpenAdmin,
  onNavigateOrders,
}: StorefrontHomeProps) {
  const { isAdmin } = useAuth();
  const { addItem } = useCart();
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('featured');

  // Build categories dynamically from actual active products added by the admin
  const dynamicCategories = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of products) {
      const cat = (p.category || '').trim();
      if (!cat) continue;
      map.set(cat, (map.get(cat) || 0) + 1);
    }
    return Array.from(map.entries()).map(([name, count]) => ({ name, count }));
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      if (selectedCategory !== 'All' && p.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'featured') return Number(b.featured) - Number(a.featured);
      if (sortBy === 'price-asc') return a.price - b.price;
      if (sortBy === 'price-desc') return b.price - a.price;
      return 0;
    });
  }, [products, selectedCategory, searchQuery, sortBy]);

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <>
    <main className="bg-white">
      {/* Section 1: Storefront Hero */}
      <section
        aria-labelledby="hero-heading"
        className="max-w-[1280px] mx-auto px-5 md:px-8 pt-10 pb-14 md:pt-14 md:pb-20"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center">
            <p className="text-xs font-medium text-[#57534E] mb-4">
              Dispatched from {shippingSettings.warehouseCity} · Pan-India delivery
            </p>
            <h1
              id="hero-heading"
              className="font-display text-[clamp(2.5rem,4.4vw,3.75rem)] font-semibold leading-[1.06] tracking-tight text-[#0A0A0A] mb-5"
            >
              Modern essentials for everyday living.
            </h1>
            <p className="text-[15px] md:text-base text-[#57534E] leading-relaxed max-w-[44ch] mb-8">
              Curated audio, carry, lighting, and daily objects delivered nationwide with simple checkout via UPI or Cash on Delivery.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => scrollToSection('catalog')}
                className="px-6 py-3 bg-[#0A0A0A] text-white text-sm font-medium hover:bg-neutral-800 transition-colors inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
              >
                <span>Explore Collection</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onNavigateOrders}
                className="px-5 py-3 border border-[#D6D3CD] text-[#0A0A0A] text-sm font-medium hover:border-[#0A0A0A] transition-colors whitespace-nowrap cursor-pointer"
              >
                Track Order
              </button>
            </div>
          </div>

          <figure className="lg:col-span-7 bg-[#F5F5F3] overflow-hidden min-h-[280px] lg:min-h-[420px]">
            <SafeImage
              src="/src/assets/images/hero_urbancart_lifestyle_1798309752234.jpg"
              alt="UrbanCart curated modern urban lifestyle collection"
              className="w-full h-full object-cover"
              fallbackLabel="UrbanCart Collection"
              loading="eager"
            />
          </figure>
        </div>
      </section>

      {/* Section 2: Dynamic Categories Quick Browse */}
      {dynamicCategories.length > 0 && (
        <section
          id="categories"
          aria-labelledby="categories-heading"
          className="max-w-[1280px] mx-auto px-5 md:px-8 py-12 border-t border-[#E5E5E0]"
        >
          <div className="mb-6">
            <p className="text-xs font-medium text-[#57534E] mb-1.5">Browse by category</p>
            <h2
              id="categories-heading"
              className="font-display text-2xl md:text-3xl font-semibold tracking-tight text-[#0A0A0A]"
            >
              Shop Categories
            </h2>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('All');
                scrollToSection('catalog');
              }}
              className={`p-4 text-left border transition-colors cursor-pointer ${
                selectedCategory === 'All'
                  ? 'border-[#0A0A0A] bg-[#0A0A0A] text-white'
                  : 'border-[#E5E5E0] bg-[#F7F7F5] text-[#0A0A0A] hover:border-[#0A0A0A]'
              }`}
            >
              <p className="text-sm font-semibold truncate">All Items</p>
              <p
                className={`text-xs font-mono mt-1 tabular-nums ${
                  selectedCategory === 'All' ? 'text-neutral-300' : 'text-[#57534E]'
                }`}
              >
                {products.length} product{products.length === 1 ? '' : 's'}
              </p>
            </button>

            {dynamicCategories.map((cat) => {
              const active = selectedCategory === cat.name;
              return (
                <button
                  key={cat.name}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(cat.name);
                    scrollToSection('catalog');
                  }}
                  className={`p-4 text-left border transition-colors cursor-pointer ${
                    active
                      ? 'border-[#0A0A0A] bg-[#0A0A0A] text-white'
                      : 'border-[#E5E5E0] bg-[#F7F7F5] text-[#0A0A0A] hover:border-[#0A0A0A]'
                  }`}
                >
                  <p className="text-sm font-semibold truncate">{cat.name}</p>
                  <p
                    className={`text-xs font-mono mt-1 tabular-nums ${
                      active ? 'text-neutral-300' : 'text-[#57534E]'
                    }`}
                  >
                    {cat.count} product{cat.count === 1 ? '' : 's'}
                  </p>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Section 3: Featured & Filterable Product Catalog */}
      <section
        id="catalog"
        aria-labelledby="catalog-heading"
        className="max-w-[1280px] mx-auto px-5 md:px-8 py-14 md:py-20 border-t border-[#E5E5E0]"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-8">
          <div>
            <p className="text-xs font-medium text-[#57534E] mb-2">Catalog</p>
            <h2
              id="catalog-heading"
              className="font-display text-3xl md:text-4xl font-semibold tracking-tight text-[#0A0A0A]"
            >
              {selectedCategory === 'All'
                ? 'Featured & Latest Arrivals'
                : selectedCategory}
            </h2>
          </div>

          <form
            role="search"
            onSubmit={(e) => e.preventDefault()}
            className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full md:w-auto"
          >
            <div className="relative flex-1 sm:w-64">
              <label htmlFor="catalog-search" className="sr-only">
                Search products
              </label>
              <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="catalog-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search products"
                className="w-full pl-9 pr-3 py-2 text-sm border border-[#E5E5E0] bg-white text-[#0A0A0A] placeholder:text-[#78716C] focus:border-[#0A0A0A] transition-colors"
              />
            </div>
            <label htmlFor="catalog-sort" className="sr-only">
              Sort products
            </label>
            <select
              id="catalog-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="px-3 py-2 text-sm border border-[#E5E5E0] bg-white text-[#0A0A0A] cursor-pointer"
            >
              <option value="featured">Featured first</option>
              <option value="latest">Latest arrivals</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
            </select>
          </form>
        </div>

        {/* Dynamic Category Filter Tabs */}
        {dynamicCategories.length > 0 && (
          <div
            role="tablist"
            aria-label="Product categories"
            className="flex items-center gap-2 overflow-x-auto pb-2 mb-8 border-b border-[#E5E5E0]"
          >
            {['All', ...dynamicCategories.map((c) => c.name)].map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3.5 py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer border-b-2 -mb-[9px] ${
                    active
                      ? 'border-[#0A0A0A] text-[#0A0A0A]'
                      : 'border-transparent text-[#57534E] hover:text-[#0A0A0A]'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        )}

        {/* Catalog States */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="space-y-3 animate-pulse">
                <div className="aspect-[4/3] bg-[#F2F2EF]" />
                <div className="h-3 w-24 bg-[#F2F2EF]" />
                <div className="h-5 w-48 bg-[#F2F2EF]" />
                <div className="h-4 w-20 bg-[#F2F2EF]" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="border border-[#E5E5E0] bg-[#F7F7F5] p-8 text-center">
            <p className="text-sm font-medium text-[#0A0A0A] mb-1">
              Unable to load catalog right now
            </p>
            <p className="text-xs text-[#57534E]">{error}</p>
          </div>
        ) : products.length === 0 ? (
          <div className="border border-[#E5E5E0] bg-[#F7F7F5] p-12 text-center">
            <h3 className="font-display text-xl font-semibold text-[#0A0A0A] mb-2">
              New arrivals coming soon
            </h3>
            <p className="text-sm text-[#57534E] max-w-md mx-auto">
              Our curated collection is being updated. Check back shortly for our latest products.
            </p>
            {isAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="mt-6 px-5 py-2.5 bg-[#0A0A0A] text-white text-sm font-medium hover:bg-neutral-800 transition-colors cursor-pointer"
              >
                Manage Products in Admin
              </button>
            )}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="py-16 text-center">
            <p className="font-display text-lg font-medium text-[#0A0A0A] mb-2">
              No products match your filter
            </p>
            <button
              type="button"
              onClick={() => {
                setSelectedCategory('All');
                setSearchQuery('');
              }}
              className="text-sm font-medium text-[#0A0A0A] underline underline-offset-4 cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
            {filteredProducts.map((product) => {
              const productHref = `#/product/${encodeURIComponent(product.id)}`;
              return (
                <article
                  key={product.id}
                  aria-labelledby={`product-title-${product.id}`}
                  className="group flex flex-col"
                >
                  <a
                    href={productHref}
                    onClick={(e) => {
                      e.preventDefault();
                      onSelectProduct(product);
                    }}
                    className="relative aspect-[4/3] w-full bg-[#F5F5F3] overflow-hidden text-left block"
                  >
                    <SafeImage
                      src={product.images[0]}
                      alt={product.name}
                      fallbackLabel={product.name}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </a>

                  <div className="pt-4 flex flex-col flex-1">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#57534E]">
                      <span>{product.category}</span>
                      <span>
                        {product.stock > 0 ? 'In stock' : 'Out of stock'}
                      </span>
                    </div>

                    <a
                      href={productHref}
                      onClick={(e) => {
                        e.preventDefault();
                        onSelectProduct(product);
                      }}
                      className="text-left mt-1.5 block"
                    >
                      <h3
                        id={`product-title-${product.id}`}
                        className="font-display text-lg font-semibold text-[#0A0A0A] group-hover:underline underline-offset-4 leading-snug"
                      >
                        {product.name}
                      </h3>
                    </a>

                    <div className="mt-3 pt-3 border-t border-[#EFEFEA] flex items-center justify-between gap-4">
                      <div>
                        <p className="font-mono text-base font-semibold text-[#0A0A0A] tabular-nums">
                          {formatINR(product.price)}
                        </p>
                        <p className="text-xs text-[#57534E] mt-0.5">
                          {product.allowCod === false
                            ? 'Online payment only'
                            : 'COD & UPI available'}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={product.stock <= 0}
                        aria-label={`Add ${product.name} to bag`}
                        onClick={() => addItem(product, 1, true)}
                        className="px-3.5 py-2 border border-[#0A0A0A] text-xs font-medium text-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-white transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Add</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>

    {/* Section 4: Clean Editorial Footer (Admin hidden from customers) */}
    <footer className="border-t border-[#E5E5E0] bg-white">
      <div className="max-w-[1280px] mx-auto px-5 md:px-8 py-12 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
        <div>
          <p className="font-display text-lg font-bold tracking-tight text-[#0A0A0A]">
            UrbanCart
          </p>
          <p className="text-xs text-[#57534E] mt-1">
            {shippingSettings.warehouseCity}, {shippingSettings.warehouseState} · Nationwide delivery
          </p>
        </div>
        <nav aria-label="Footer navigation">
          <ul className="flex flex-wrap items-center gap-6 text-sm text-[#57534E]">
            <li>
              <a
                href="#/catalog"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection('catalog');
                }}
                className="hover:text-[#0A0A0A]"
              >
                Shop
              </a>
            </li>
            <li>
              <a
                href="#/categories"
                onClick={(e) => {
                  e.preventDefault();
                  scrollToSection('categories');
                }}
                className="hover:text-[#0A0A0A]"
              >
                Categories
              </a>
            </li>
            <li>
              <a
                href="#/orders"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigateOrders();
                }}
                className="hover:text-[#0A0A0A]"
              >
                Track Order
              </a>
            </li>
            {isAdmin && (
              <li>
                <a
                  href="#/admin"
                  onClick={(e) => {
                    e.preventDefault();
                    onOpenAdmin();
                  }}
                  className="hover:text-[#0A0A0A]"
                >
                  Admin Panel
                </a>
              </li>
            )}
          </ul>
        </nav>
      </div>
      <div className="border-t border-[#EFEFEA]">
        <div className="max-w-[1280px] mx-auto px-5 md:px-8 py-4 text-xs text-[#78716C] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <span>© {new Date().getFullYear()} UrbanCart. All rights reserved.</span>
          <span>Secure UPI &amp; Cash on Delivery checkout</span>
        </div>
      </div>
    </footer>
    </>
  );
}
