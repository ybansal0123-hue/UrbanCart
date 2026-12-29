import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  LayoutDashboard,
  LogOut,
  Package,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import {
  DEFAULT_UPI_ID,
  DEFAULT_WHATSAPP_NUMBER,
  ORDER_STATUSES,
  PAYMENT_STATUSES,
  calculateShipmentShipping,
  formatINR,
  formatPaymentMethodLabel,
  formatWeight,
  shippingSettingsSchema,
  type OrderRecord,
  type OrderStatus,
  type PaymentStatus,
  type Product,
  type ProductSource,
  type ShippingSettings,
} from '../../shared/shipping';
import { useAuth } from '../context/AuthContext';
import { FIREBASE_CONFIG } from '../lib/firebase';
import {
  fetchAllOrdersAdmin,
  fetchAllProductSourcesAdmin,
  fetchAllProductsAdmin,
  fetchShippingSettings,
  formatOrderDate,
  removeProduct,
  saveShippingSettings,
  seedStarterCatalogAndSettings,
  toggleProductStatus,
  updateOrderAdmin,
} from '../lib/storefrontService';
import { AdminProductModal } from './AdminProductModal';
import { SafeImage } from './SafeImage';

type AdminTab = 'dashboard' | 'products' | 'orders' | 'shipping' | 'setup';

interface AdminDashboardProps {
  onExitToStore: () => void;
  onCatalogUpdated: () => void;
}

export function AdminDashboard({
  onExitToStore,
  onCatalogUpdated,
}: AdminDashboardProps) {
  const { user, authReady, isAdmin, checkingAdmin, signInWithGoogle, signOut } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');

  const [products, setProducts] = useState<Product[]>([]);
  const [productSources, setProductSources] = useState<Record<string, ProductSource>>({});
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [shippingSettings, setShippingSettings] = useState<ShippingSettings | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  // Product modal state
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  // Order search & detail drawer
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'All' | OrderStatus>('All');
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);

  // Order edit state
  const [editStatus, setEditStatus] = useState<OrderStatus>('Pending Confirmation');
  const [editPaymentStatus, setEditPaymentStatus] = useState<PaymentStatus>('Pending');
  const [editCourier, setEditCourier] = useState('');
  const [editTrackingNo, setEditTrackingNo] = useState('');
  const [editTrackingUrl, setEditTrackingUrl] = useState('');
  const [editShippingCharge, setEditShippingCharge] = useState('0');
  const [editOverrideReason, setEditOverrideReason] = useState('');
  const [editAdminNotes, setEditAdminNotes] = useState('');
  const [savingOrder, setSavingOrder] = useState(false);

  // Shipping simulator test weights
  const [simWeightA, setSimWeightA] = useState(200);
  const [simWeightB, setSimWeightB] = useState(350);

  const loadAll = async () => {
    setLoadingData(true);
    try {
      const [p, sMap, o, s] = await Promise.all([
        fetchAllProductsAdmin(),
        fetchAllProductSourcesAdmin(),
        fetchAllOrdersAdmin(),
        fetchShippingSettings(),
      ]);
      setProducts(p);
      setProductSources(sMap);
      setOrders(o);
      setShippingSettings(s);
    } catch (err) {
      let msg = err instanceof Error ? err.message : 'Unable to load admin records.';
      try {
        const j = JSON.parse(msg) as { error?: string };
        if (j.error) msg = j.error;
      } catch {
        // plain text
      }
      setFeedback({ type: 'err', text: msg });
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (authReady && user && isAdmin) {
      void loadAll();
    }
  }, [authReady, user, isAdmin]);

  const kpis = useMemo(() => {
    const pending = orders.filter((o) => o.orderStatus === 'Pending Confirmation').length;
    const confirmed = orders.filter((o) =>
      ['Confirmed', 'Processing', 'Shipped', 'Delivered'].includes(o.orderStatus)
    ).length;
    const cancelled = orders.filter((o) => o.orderStatus === 'Cancelled').length;
    const totalSales = orders
      .filter((o) => o.orderStatus !== 'Cancelled')
      .reduce((sum, o) => sum + (Number(o.finalAmount) || 0), 0);
    return {
      totalProducts: products.length,
      totalOrders: orders.length,
      pending,
      confirmed,
      cancelled,
      totalSales,
    };
  }, [products, orders]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderStatusFilter !== 'All' && o.orderStatus !== orderStatusFilter) return false;
      if (!q) return true;
      return (
        o.orderId.toLowerCase().includes(q) ||
        o.phone.includes(q) ||
        o.customerName.toLowerCase().includes(q)
      );
    });
  }, [orders, orderSearch, orderStatusFilter]);

  const openOrderEditor = (order: OrderRecord) => {
    setSelectedOrder(order);
    setEditStatus(order.orderStatus);
    setEditPaymentStatus(order.paymentStatus);
    setEditCourier(order.trackingCourier);
    setEditTrackingNo(order.trackingNumber);
    setEditTrackingUrl(order.trackingUrl);
    setEditShippingCharge(String(order.shippingCharge));
    setEditOverrideReason(order.shippingOverrideReason);
    setEditAdminNotes(order.adminNotes);
  };

  const handleSaveOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    setSavingOrder(true);
    setFeedback(null);
    try {
      const nextShipping = Math.max(0, Math.round(Number(editShippingCharge) || 0));
      const nextFinal = selectedOrder.subtotal + nextShipping;
      await updateOrderAdmin(selectedOrder.orderId, {
        orderStatus: editStatus,
        paymentStatus: editPaymentStatus,
        trackingCourier: editCourier,
        trackingNumber: editTrackingNo,
        trackingUrl: editTrackingUrl,
        shippingCharge: nextShipping,
        shippingOverrideReason: editOverrideReason,
        finalAmount: nextFinal,
        adminNotes: editAdminNotes,
      });
      setSelectedOrder(null);
      setFeedback({ type: 'ok', text: `Order ${selectedOrder.orderId} updated.` });
      await loadAll();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to update order.',
      });
    } finally {
      setSavingOrder(false);
    }
  };

  const handleSeedStarter = async () => {
    setFeedback(null);
    setLoadingData(true);
    try {
      const count = await seedStarterCatalogAndSettings();
      await loadAll();
      onCatalogUpdated();
      setFeedback({
        type: 'ok',
        text: `Loaded ${count} curated starter products and default shipping settings into Firestore.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to seed starter catalog.',
      });
    } finally {
      setLoadingData(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!shippingSettings) return;
    setFeedback(null);

    const parsed = shippingSettingsSchema.safeParse({
      ratePerKg: Number(shippingSettings.ratePerKg),
      minBillableWeightGrams: Number(shippingSettings.minBillableWeightGrams),
      slabIncrementGrams: Number(shippingSettings.slabIncrementGrams),
      freeShippingThreshold: Number(shippingSettings.freeShippingThreshold),
      warehouseName: shippingSettings.warehouseName,
      warehouseAddress: shippingSettings.warehouseAddress,
      warehouseCity: shippingSettings.warehouseCity,
      warehouseState: shippingSettings.warehouseState,
      warehousePin: shippingSettings.warehousePin,
      onlinePaymentConfigured: true,
      upiId: shippingSettings.upiId || DEFAULT_UPI_ID,
      whatsappNumber: shippingSettings.whatsappNumber || DEFAULT_WHATSAPP_NUMBER,
    });

    if (!parsed.success) {
      setFeedback({
        type: 'err',
        text: parsed.error.issues[0]?.message || 'Check shipping configuration values.',
      });
      return;
    }

    try {
      await saveShippingSettings(parsed.data);
      onCatalogUpdated();
      setFeedback({ type: 'ok', text: 'Shipping and warehouse settings saved to Firestore.' });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Failed to save settings.',
      });
    }
  };

  // Unauthenticated or non-admin gate
  if (!authReady || checkingAdmin) {
    return (
      <div className="min-h-screen bg-white flex items-center justify-center p-6">
        <p className="text-sm text-[#57534E]">Verifying admin credentials…</p>
      </div>
    );
  }

  if (!user || !isAdmin) {
    return (
      <div className="min-h-screen bg-[#F7F7F5] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-[#E5E5E0] p-8">
          <p className="font-display text-lg font-bold tracking-tight text-[#0A0A0A] mb-6">
            UrbanCart Admin
          </p>
          <h1 className="font-display text-2xl font-semibold text-[#0A0A0A] mb-2">
            {!user ? 'Sign in required' : 'Access restricted'}
          </h1>
          <p className="text-sm text-[#57534E] leading-relaxed mb-6">
            {!user
              ? 'Authenticate with an authorized Firebase admin account to manage products, orders, and dynamic shipping rules.'
              : `Your account (${user.email}) is not registered as a verified UrbanCart administrator.`}
          </p>
          <div className="flex flex-col gap-3">
            {!user ? (
              <button
                type="button"
                onClick={() => signInWithGoogle()}
                className="w-full py-3 px-4 bg-[#0A0A0A] text-white text-sm font-medium hover:bg-neutral-800 transition-colors cursor-pointer"
              >
                Sign in with Google
              </button>
            ) : (
              <button
                type="button"
                onClick={() => signOut()}
                className="w-full py-3 px-4 border border-[#0A0A0A] text-[#0A0A0A] text-sm font-medium hover:bg-[#F7F7F5] transition-colors cursor-pointer"
              >
                Sign out and switch account
              </button>
            )}
            <button
              type="button"
              onClick={onExitToStore}
              className="w-full py-2.5 px-4 text-sm text-[#57534E] hover:text-[#0A0A0A] transition-colors cursor-pointer"
            >
              Return to Storefront
            </button>
          </div>
        </div>
      </div>
    );
  }

  const navItems: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'products', label: 'Products', icon: <Package className="w-4 h-4" /> },
    { id: 'orders', label: 'Orders', icon: <ShoppingBag className="w-4 h-4" /> },
    { id: 'shipping', label: 'Shipping', icon: <Truck className="w-4 h-4" /> },
    { id: 'setup', label: 'Firebase & Docs', icon: <BookOpen className="w-4 h-4" /> },
  ];

  const simCombined = shippingSettings
    ? calculateShipmentShipping(
        [
          { price: 1500, weightGrams: simWeightA, quantity: 1 },
          { price: 2200, weightGrams: simWeightB, quantity: 1 },
        ],
        shippingSettings
      )
    : null;

  return (
    <div className="min-h-screen bg-[#F7F7F5] flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-60 bg-white border-b lg:border-b-0 lg:border-r border-[#E5E5E0] flex flex-col shrink-0">
        <div className="h-16 px-6 border-b border-[#E5E5E0] flex items-center justify-between">
          <span className="font-display text-lg font-bold tracking-tight text-[#0A0A0A]">
            UrbanCart
          </span>
          <span className="text-xs text-[#57534E]">Admin</span>
        </div>

        <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setFeedback(null);
                }}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0A0A0A] text-white'
                    : 'text-[#57534E] hover:bg-[#F7F7F5] hover:text-[#0A0A0A]'
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="hidden lg:flex flex-col mt-auto p-4 border-t border-[#E5E5E0] gap-2">
          <p className="text-xs text-[#57534E] truncate">{user.email}</p>
          <button
            type="button"
            onClick={onExitToStore}
            className="flex items-center gap-2 text-xs font-medium text-[#0A0A0A] hover:underline py-1 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Storefront</span>
          </button>
          <button
            type="button"
            onClick={() => signOut()}
            className="flex items-center gap-2 text-xs text-[#57534E] hover:text-[#B91C1C] py-1 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 bg-white border-b border-[#E5E5E0] px-6 md:px-8 flex items-center justify-between gap-4">
          <p className="text-sm font-medium text-[#0A0A0A]">
            Admin / {navItems.find((i) => i.id === activeTab)?.label}
          </p>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onExitToStore}
              className="lg:hidden text-xs font-medium text-[#0A0A0A] underline cursor-pointer"
            >
              Storefront
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingProduct(null);
                setProductModalOpen(true);
              }}
              className="px-4 py-2 bg-[#0A0A0A] text-white text-xs font-medium hover:bg-neutral-800 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Product</span>
            </button>
          </div>
        </header>

        <main className="p-6 md:p-8 max-w-[1200px] w-full space-y-6">
          {feedback && (
            <div
              className={`border p-3.5 text-sm flex items-center justify-between gap-4 ${
                feedback.type === 'ok'
                  ? 'border-[#15803D]/30 bg-[#F0FDF4] text-[#15803D]'
                  : 'border-[#B91C1C]/30 bg-[#FEF2F2] text-[#B91C1C]'
              }`}
            >
              <span>{feedback.text}</span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* TAB: DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
                {[
                  { label: 'Total products', value: String(kpis.totalProducts) },
                  { label: 'Total orders', value: String(kpis.totalOrders) },
                  { label: 'Pending orders', value: String(kpis.pending) },
                  { label: 'Confirmed & active', value: String(kpis.confirmed) },
                  { label: 'Cancelled orders', value: String(kpis.cancelled) },
                  { label: 'Total sales', value: formatINR(kpis.totalSales) },
                ].map((metric) => (
                  <div key={metric.label} className="bg-white border border-[#E5E5E0] p-5">
                    <p className="text-xs text-[#57534E]">{metric.label}</p>
                    <p className="font-mono text-2xl font-semibold text-[#0A0A0A] mt-2 tabular-nums">
                      {loadingData ? '—' : metric.value}
                    </p>
                  </div>
                ))}
              </div>

              {products.length === 0 && !loadingData && (
                <div className="bg-white border border-[#E5E5E0] p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-base font-semibold text-[#0A0A0A]">
                      Initialize starter catalog
                    </h2>
                    <p className="text-xs text-[#57534E] mt-1">
                      Populate 6 curated products and default shipping settings (₹80/kg, 1 kg minimum) in Firestore.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleSeedStarter}
                    className="px-5 py-2.5 bg-[#0A0A0A] text-white text-xs font-medium hover:bg-neutral-800 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Seed Starter Catalog
                  </button>
                </div>
              )}

              <div className="bg-white border border-[#E5E5E0]">
                <div className="px-5 py-4 border-b border-[#E5E5E0] flex items-center justify-between">
                  <h2 className="font-display text-base font-semibold text-[#0A0A0A]">
                    Recent Orders
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveTab('orders')}
                    className="text-xs font-medium text-[#0A0A0A] underline cursor-pointer"
                  >
                    View all
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#F7F7F5] text-xs text-[#57534E]">
                      <tr>
                        <th className="text-left font-medium px-5 py-3">Order ID</th>
                        <th className="text-left font-medium px-5 py-3">Customer</th>
                        <th className="text-left font-medium px-5 py-3">Status</th>
                        <th className="text-right font-medium px-5 py-3">Weight</th>
                        <th className="text-right font-medium px-5 py-3">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E5E5E0]">
                      {orders.slice(0, 5).map((order) => (
                        <tr
                          key={order.orderId}
                          onClick={() => openOrderEditor(order)}
                          className="hover:bg-[#F7F7F5] cursor-pointer"
                        >
                          <td className="px-5 py-3 font-mono text-xs font-medium">
                            {order.orderId}
                          </td>
                          <td className="px-5 py-3 text-[#0A0A0A]">{order.customerName}</td>
                          <td className="px-5 py-3 text-xs text-[#57534E]">
                            {order.orderStatus}
                          </td>
                          <td className="px-5 py-3 text-right font-mono text-xs tabular-nums">
                            {formatWeight(order.totalWeightGrams)}
                          </td>
                          <td className="px-5 py-3 text-right font-mono font-medium tabular-nums">
                            {formatINR(order.finalAmount)}
                          </td>
                        </tr>
                      ))}
                      {orders.length === 0 && (
                        <tr>
                          <td
                            colSpan={5}
                            className="px-5 py-8 text-center text-xs text-[#57534E]"
                          >
                            No orders placed yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB: PRODUCTS */}
          {activeTab === 'products' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <h2 className="font-display text-xl font-semibold text-[#0A0A0A]">
                  Product Management ({products.length})
                </h2>
                {products.length === 0 && (
                  <button
                    type="button"
                    onClick={handleSeedStarter}
                    className="px-4 py-2 border border-[#0A0A0A] text-xs font-medium hover:bg-[#0A0A0A] hover:text-white transition-colors cursor-pointer"
                  >
                    Seed Starter Catalog
                  </button>
                )}
              </div>

              <div className="bg-white border border-[#E5E5E0] overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#F7F7F5] text-xs text-[#57534E]">
                    <tr>
                      <th className="text-left font-medium px-4 py-3">Product</th>
                      <th className="text-left font-medium px-4 py-3">Category</th>
                      <th className="text-right font-medium px-4 py-3">Price</th>
                      <th className="text-right font-medium px-4 py-3">Weight</th>
                      <th className="text-right font-medium px-4 py-3">Stock</th>
                      <th className="text-left font-medium px-4 py-3">Payment</th>
                      <th className="text-left font-medium px-4 py-3">Status</th>
                      <th className="text-right font-medium px-4 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E5E0]">
                    {products.map((p) => (
                      <tr key={p.id} className="hover:bg-[#FAFAF8]">
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-9 bg-[#F5F5F3] shrink-0 overflow-hidden">
                              <SafeImage src={p.images[0]} alt={p.name} fallbackLabel="" />
                            </div>
                            <div className="min-w-0">
                              <span className="font-medium text-[#0A0A0A] truncate block max-w-[200px]">
                                {p.name}
                              </span>
                              {productSources[p.id]?.actualItemName && (
                                <span className="text-[11px] text-[#57534E] truncate block max-w-[200px]">
                                  Source: {productSources[p.id].actualItemName}
                                </span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-xs text-[#57534E]">{p.category}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          {formatINR(p.price)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs tabular-nums">
                          {formatWeight(p.weightGrams)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">
                          {p.stock}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#57534E]">
                          {p.allowCod === false ? 'Online only' : 'COD & UPI'}
                        </td>
                        <td className="px-4 py-3">
                          <button
                            type="button"
                            onClick={async () => {
                              await toggleProductStatus(
                                p.id,
                                p.status === 'active' ? 'inactive' : 'active'
                              );
                              await loadAll();
                              onCatalogUpdated();
                            }}
                            className={`text-xs font-medium underline underline-offset-4 cursor-pointer ${
                              p.status === 'active' ? 'text-[#15803D]' : 'text-[#78716C]'
                            }`}
                          >
                            {p.status === 'active' ? 'Active' : 'Inactive'}
                          </button>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProduct(p);
                              setProductModalOpen(true);
                            }}
                            className="text-xs font-medium text-[#0A0A0A] hover:underline mr-3 cursor-pointer"
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${p.name}`}
                            onClick={async () => {
                              await removeProduct(p.id);
                              await loadAll();
                              onCatalogUpdated();
                              setFeedback({ type: 'ok', text: `Deleted ${p.name}.` });
                            }}
                            className="text-[#78716C] hover:text-[#B91C1C] align-middle cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4 inline" />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {products.length === 0 && (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-4 py-10 text-center text-xs text-[#57534E]"
                        >
                          No products found. Click "Add Product" or "Seed Starter Catalog".
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB: ORDERS */}
          {activeTab === 'orders' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="relative flex-1 max-w-sm">
                  <Search className="w-4 h-4 text-[#78716C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="search"
                    value={orderSearch}
                    onChange={(e) => setOrderSearch(e.target.value)}
                    placeholder="Search Order ID or phone number"
                    className="w-full pl-9 pr-3 py-2 text-sm border border-[#E5E5E0] bg-white focus:border-[#0A0A0A]"
                  />
                </div>
                <select
                  value={orderStatusFilter}
                  onChange={(e) =>
                    setOrderStatusFilter(e.target.value as 'All' | OrderStatus)
                  }
                  className="px-3 py-2 text-sm border border-[#E5E5E0] bg-white cursor-pointer"
                >
                  <option value="All">All statuses</option>
                  {ORDER_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>

              <div className="bg-white border border-[#E5E5E0] overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#F7F7F5] text-xs text-[#57534E]">
                    <tr>
                      <th className="text-left font-medium px-4 py-3">Order ID</th>
                      <th className="text-left font-medium px-4 py-3">Date</th>
                      <th className="text-left font-medium px-4 py-3">Customer / Phone</th>
                      <th className="text-left font-medium px-4 py-3">Payment</th>
                      <th className="text-left font-medium px-4 py-3">Status</th>
                      <th className="text-right font-medium px-4 py-3">Total</th>
                      <th className="text-right font-medium px-4 py-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E5E5E0]">
                    {filteredOrders.map((order) => (
                      <tr key={order.orderId} className="hover:bg-[#FAFAF8]">
                        <td className="px-4 py-3 font-mono text-xs font-medium">
                          {order.orderId}
                        </td>
                        <td className="px-4 py-3 text-xs text-[#57534E] whitespace-nowrap">
                          {formatOrderDate(order.createdAt)}
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-sm font-medium text-[#0A0A0A]">
                            {order.customerName}
                          </p>
                          <p className="font-mono text-xs text-[#57534E]">
                            {order.phone}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs text-[#57534E]">
                          {formatPaymentMethodLabel(order.paymentMethod)} · {order.paymentStatus}
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-[#0A0A0A]">
                          {order.orderStatus}
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                          {formatINR(order.finalAmount)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => openOrderEditor(order)}
                            className="text-xs font-medium text-[#0A0A0A] underline underline-offset-4 cursor-pointer"
                          >
                            Manage
                          </button>
                        </td>
                      </tr>
                    ))}
                    {filteredOrders.length === 0 && (
                      <tr>
                        <td
                          colSpan={7}
                          className="px-4 py-10 text-center text-xs text-[#57534E]"
                        >
                          No matching orders found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB: SHIPPING & WAREHOUSE */}
          {activeTab === 'shipping' && shippingSettings && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <form
                onSubmit={handleSaveSettings}
                className="lg:col-span-7 bg-white border border-[#E5E5E0] p-6 space-y-5"
              >
                <h2 className="font-display text-lg font-semibold text-[#0A0A0A]">
                  Dynamic Shipping & Warehouse Settings
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-[#0A0A0A] mb-1.5">
                      Shipping Rate per KG (₹)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={shippingSettings.ratePerKg}
                      onChange={(e) =>
                        setShippingSettings({
                          ...shippingSettings,
                          ratePerKg: Number(e.target.value),
                        })
                      }
                      className="w-full px-3 py-2 text-sm font-mono border border-[#E5E5E0]"
                    />
                    {shippingSettings.ratePerKg !== 80 && (
                      <button
                        type="button"
                        onClick={() =>
                          setShippingSettings({ ...shippingSettings, ratePerKg: 80 })
                        }
                        className="mt-1 text-xs text-[#0A0A0A] underline underline-offset-2 cursor-pointer"
                      >
                        Set to ₹80/kg
                      </button>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#0A0A0A] mb-1.5">
                      Min Billable Weight (grams)
                    </label>
                    <input
                      type="number"
                      min={100}
                      step={50}
                      value={shippingSettings.minBillableWeightGrams}
                      onChange={(e) =>
                        setShippingSettings({
                          ...shippingSettings,
                          minBillableWeightGrams: Number(e.target.value),
                        })
                      }
                      className="w-full px-3 py-2 text-sm font-mono border border-[#E5E5E0]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#0A0A0A] mb-1.5">
                      Weight Slab Increment (grams)
                    </label>
                    <input
                      type="number"
                      min={100}
                      step={50}
                      value={shippingSettings.slabIncrementGrams}
                      onChange={(e) =>
                        setShippingSettings({
                          ...shippingSettings,
                          slabIncrementGrams: Number(e.target.value),
                        })
                      }
                      className="w-full px-3 py-2 text-sm font-mono border border-[#E5E5E0]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#0A0A0A] mb-1.5">
                      Free Shipping Above (₹, 0 = off)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={shippingSettings.freeShippingThreshold}
                      onChange={(e) =>
                        setShippingSettings({
                          ...shippingSettings,
                          freeShippingThreshold: Number(e.target.value),
                        })
                      }
                      className="w-full px-3 py-2 text-sm font-mono border border-[#E5E5E0]"
                    />
                  </div>
                </div>

                <div className="pt-4 border-t border-[#E5E5E0] space-y-4">
                  <h3 className="text-sm font-semibold text-[#0A0A0A]">
                    Direct UPI QR &amp; WhatsApp Order Settings
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#0A0A0A] mb-1.5">
                        Merchant UPI ID
                      </label>
                      <input
                        type="text"
                        value={shippingSettings.upiId || DEFAULT_UPI_ID}
                        onChange={(e) =>
                          setShippingSettings({
                            ...shippingSettings,
                            upiId: e.target.value,
                          })
                        }
                        placeholder="9557159074@ptsbi"
                        className="w-full px-3 py-2 text-sm font-mono border border-[#E5E5E0]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#0A0A0A] mb-1.5">
                        WhatsApp Order Number (10 digits)
                      </label>
                      <input
                        type="tel"
                        maxLength={10}
                        value={shippingSettings.whatsappNumber || DEFAULT_WHATSAPP_NUMBER}
                        onChange={(e) =>
                          setShippingSettings({
                            ...shippingSettings,
                            whatsappNumber: e.target.value.replace(/\D/g, '').slice(0, 10),
                          })
                        }
                        placeholder="9557159074"
                        className="w-full px-3 py-2 text-sm font-mono border border-[#E5E5E0]"
                      />
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-[#E5E5E0] space-y-4">
                  <h3 className="text-sm font-semibold text-[#0A0A0A]">
                    Origin Warehouse Information
                  </h3>
                  <div>
                    <label className="block text-xs font-medium text-[#0A0A0A] mb-1.5">
                      Warehouse Name
                    </label>
                    <input
                      type="text"
                      value={shippingSettings.warehouseName}
                      onChange={(e) =>
                        setShippingSettings({
                          ...shippingSettings,
                          warehouseName: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#E5E5E0]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#0A0A0A] mb-1.5">
                      Address
                    </label>
                    <input
                      type="text"
                      value={shippingSettings.warehouseAddress}
                      onChange={(e) =>
                        setShippingSettings({
                          ...shippingSettings,
                          warehouseAddress: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 text-sm border border-[#E5E5E0]"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-[#0A0A0A] mb-1.5">
                        City
                      </label>
                      <input
                        type="text"
                        value={shippingSettings.warehouseCity}
                        onChange={(e) =>
                          setShippingSettings({
                            ...shippingSettings,
                            warehouseCity: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 text-sm border border-[#E5E5E0]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#0A0A0A] mb-1.5">
                        State
                      </label>
                      <input
                        type="text"
                        value={shippingSettings.warehouseState}
                        onChange={(e) =>
                          setShippingSettings({
                            ...shippingSettings,
                            warehouseState: e.target.value,
                          })
                        }
                        className="w-full px-3 py-2 text-sm border border-[#E5E5E0]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-[#0A0A0A] mb-1.5">
                        PIN Code
                      </label>
                      <input
                        type="text"
                        maxLength={6}
                        value={shippingSettings.warehousePin}
                        onChange={(e) =>
                          setShippingSettings({
                            ...shippingSettings,
                            warehousePin: e.target.value.replace(/\D/g, '').slice(0, 6),
                          })
                        }
                        className="w-full px-3 py-2 text-sm font-mono border border-[#E5E5E0]"
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  className="px-6 py-2.5 bg-[#0A0A0A] text-white text-sm font-medium hover:bg-neutral-800 cursor-pointer"
                >
                  Save Shipping Settings
                </button>
              </form>

              <div className="lg:col-span-5 bg-white border border-[#E5E5E0] p-6 space-y-4">
                <h3 className="font-display text-base font-semibold text-[#0A0A0A]">
                  Combined Shipment Test Simulator
                </h3>
                <p className="text-xs text-[#57534E]">
                  Verify how multiple items combine into a single billable parcel weight.
                </p>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[#57534E] mb-1">Item A (grams)</label>
                    <input
                      type="number"
                      min={0}
                      value={simWeightA}
                      onChange={(e) => setSimWeightA(Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 text-sm font-mono border border-[#E5E5E0]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#57534E] mb-1">Item B (grams)</label>
                    <input
                      type="number"
                      min={0}
                      value={simWeightB}
                      onChange={(e) => setSimWeightB(Number(e.target.value) || 0)}
                      className="w-full px-3 py-2 text-sm font-mono border border-[#E5E5E0]"
                    />
                  </div>
                </div>
                {simCombined && (
                  <div className="border-t border-[#E5E5E0] pt-4 space-y-2 text-sm">
                    <div className="flex justify-between text-[#57534E]">
                      <span>Combined weight</span>
                      <span className="font-mono text-[#0A0A0A] tabular-nums">
                        {formatWeight(simCombined.totalWeightGrams)}
                      </span>
                    </div>
                    <div className="flex justify-between text-[#57534E]">
                      <span>Billable weight</span>
                      <span className="font-mono text-[#0A0A0A] tabular-nums">
                        {formatWeight(simCombined.billableWeightGrams)}
                      </span>
                    </div>
                    <div className="flex justify-between font-semibold text-[#0A0A0A]">
                      <span>Single parcel charge</span>
                      <span className="font-mono tabular-nums">
                        {formatINR(simCombined.shippingCharge)}
                      </span>
                    </div>
                    <p className="text-xs text-[#57534E]">{simCombined.slabAppliedLabel}.</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB: FIREBASE & DEPLOYMENT DOCS */}
          {activeTab === 'setup' && (
            <div className="bg-white border border-[#E5E5E0] p-6 md:p-8 space-y-6">
              <div>
                <h2 className="font-display text-xl font-semibold text-[#0A0A0A] mb-2">
                  Firebase Configuration & Hosting Guide
                </h2>
                <p className="text-sm text-[#57534E]">
                  Your live UrbanCart project is connected to Firestore Enterprise and Firebase Authentication.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs border-y border-[#E5E5E0] py-4">
                <div>
                  <p className="text-[#57534E]">Firebase Project ID</p>
                  <p className="font-mono text-sm text-[#0A0A0A] mt-0.5">
                    {FIREBASE_CONFIG.projectId}
                  </p>
                </div>
                <div>
                  <p className="text-[#57534E]">Firestore Database ID</p>
                  <p className="font-mono text-sm text-[#0A0A0A] mt-0.5">
                    {FIREBASE_CONFIG.firestoreDatabaseId}
                  </p>
                </div>
              </div>

              <div className="space-y-3 text-sm text-[#0A0A0A]">
                <h3 className="font-semibold">Included Security & Deployment Files</h3>
                <ul className="list-disc pl-5 space-y-1 text-[#57534E] text-sm">
                  <li><code className="font-mono text-xs text-[#0A0A0A]">firestore.rules</code> — Deployed hardened rules isolating order PII and enforcing admin RBAC.</li>
                  <li><code className="font-mono text-xs text-[#0A0A0A]">storage.rules</code> — Public read for product photos, admin-only uploads under 5 MB.</li>
                  <li><code className="font-mono text-xs text-[#0A0A0A]">functions/src/index.ts</code> — Cloud Functions v2 for secure server-side order creation and admin status updates.</li>
                  <li><code className="font-mono text-xs text-[#0A0A0A]">FIREBASE_SETUP.md</code> — Step-by-step Storage, Auth, UPI QR / WhatsApp, and Firebase Hosting guide.</li>
                </ul>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-medium text-[#0A0A0A]">Deploy to Firebase Hosting</p>
                <pre className="bg-[#F7F7F5] border border-[#E5E5E0] p-4 text-xs font-mono overflow-x-auto text-[#0A0A0A]">
{`npm run build
firebase login
firebase use ${FIREBASE_CONFIG.projectId}
firebase deploy --only hosting,firestore:rules,storage,functions`}
                </pre>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Add / Edit Product Modal */}
      {productModalOpen && shippingSettings && (
        <AdminProductModal
          existingProduct={editingProduct}
          existingSource={editingProduct ? productSources[editingProduct.id] || null : null}
          availableCategories={Array.from(new Set(products.map((p) => p.category)))}
          shippingSettings={shippingSettings}
          onClose={() => setProductModalOpen(false)}
          onSaved={async () => {
            setProductModalOpen(false);
            await loadAll();
            onCatalogUpdated();
            setFeedback({
              type: 'ok',
              text: editingProduct ? 'Product updated.' : 'New product published.',
            });
          }}
        />
      )}

      {/* Order Management Drawer */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button
            type="button"
            aria-label="Close order details"
            onClick={() => setSelectedOrder(null)}
            className="fixed inset-0 bg-black/40 cursor-default"
          />
          <aside className="relative w-full max-w-lg bg-white h-full overflow-y-auto border-l border-[#E5E5E0] shadow-xl flex flex-col">
            <div className="px-6 py-4 border-b border-[#E5E5E0] flex items-center justify-between sticky top-0 bg-white">
              <div>
                <h2 className="font-mono text-base font-semibold text-[#0A0A0A]">
                  {selectedOrder.orderId}
                </h2>
                <p className="text-xs text-[#57534E]">
                  {formatOrderDate(selectedOrder.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="p-1.5 text-[#57534E] hover:text-[#0A0A0A] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveOrder} className="p-6 space-y-5 flex-1">
              <div className="text-sm space-y-1 pb-4 border-b border-[#E5E5E0]">
                <p className="font-semibold text-[#0A0A0A]">
                  {selectedOrder.customerName}
                </p>
                <p className="font-mono text-xs text-[#57534E]">
                  +91 {selectedOrder.phone} · {selectedOrder.customerEmail}
                </p>
                <p className="text-xs text-[#57534E] leading-relaxed">
                  {selectedOrder.address}, {selectedOrder.city}, {selectedOrder.state}{' '}
                  {selectedOrder.pinCode}
                </p>
                <p className="text-xs text-[#0A0A0A] pt-1">
                  Method: {formatPaymentMethodLabel(selectedOrder.paymentMethod)}
                  {selectedOrder.upiTransactionRef
                    ? ` · UTR: ${selectedOrder.upiTransactionRef}`
                    : ''}
                </p>
              </div>

              <div className="space-y-2 pb-4 border-b border-[#E5E5E0]">
                {selectedOrder.items.map((item) => {
                  const src = productSources[item.productId];
                  return (
                    <div
                      key={`${selectedOrder.orderId}-${item.productId}`}
                      className="flex justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="text-[#0A0A0A] block">
                          {item.name} × {item.quantity} ({formatWeight(item.lineWeightGrams)})
                        </span>
                        {src?.actualItemName && (
                          <span className="text-[11px] font-medium text-[#57534E] block mt-0.5">
                            Actual source: {src.actualItemName}
                            {src.sourceNote ? ` (${src.sourceNote})` : ''}
                          </span>
                        )}
                      </div>
                      <span className="font-mono tabular-nums shrink-0">
                        {formatINR(item.lineTotal)}
                      </span>
                    </div>
                  );
                })}
                <div className="flex justify-between text-xs text-[#57534E] pt-2 border-t border-[#EFEFEA]">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums text-[#0A0A0A]">
                    {formatINR(selectedOrder.subtotal)}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-[#0A0A0A] mb-1">
                    Order Status
                  </label>
                  <select
                    value={editStatus}
                    onChange={(e) => setEditStatus(e.target.value as OrderStatus)}
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E0] bg-white cursor-pointer"
                  >
                    {ORDER_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#0A0A0A] mb-1">
                    Payment Status
                  </label>
                  <select
                    value={editPaymentStatus}
                    onChange={(e) => setEditPaymentStatus(e.target.value as PaymentStatus)}
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E0] bg-white cursor-pointer"
                  >
                    {PAYMENT_STATUSES.map((pst) => (
                      <option key={pst} value={pst}>
                        {pst}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Admin shipping charge override */}
              <div className="grid grid-cols-2 gap-4 bg-[#F7F7F5] border border-[#E5E5E0] p-4">
                <div>
                  <label className="block text-xs font-medium text-[#0A0A0A] mb-1">
                    Shipping Charge (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={editShippingCharge}
                    onChange={(e) => setEditShippingCharge(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono border border-[#E5E5E0] bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#0A0A0A] mb-1">
                    Recalculated Total
                  </label>
                  <p className="font-mono text-base font-semibold text-[#0A0A0A] py-2 tabular-nums">
                    {formatINR(
                      selectedOrder.subtotal + Math.max(0, Number(editShippingCharge) || 0)
                    )}
                  </p>
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-[#0A0A0A] mb-1">
                    Override Reason (optional)
                  </label>
                  <input
                    type="text"
                    value={editOverrideReason}
                    onChange={(e) => setEditOverrideReason(e.target.value)}
                    placeholder="e.g. Remote zone surcharge or courtesy discount"
                    className="w-full px-3 py-2 text-xs border border-[#E5E5E0] bg-white"
                  />
                </div>
              </div>

              {/* Tracking Info */}
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#0A0A0A] mb-1">
                      Courier Partner
                    </label>
                    <input
                      type="text"
                      value={editCourier}
                      onChange={(e) => setEditCourier(e.target.value)}
                      placeholder="Delhivery / BlueDart"
                      className="w-full px-3 py-2 text-sm border border-[#E5E5E0]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#0A0A0A] mb-1">
                      Tracking Number
                    </label>
                    <input
                      type="text"
                      value={editTrackingNo}
                      onChange={(e) => setEditTrackingNo(e.target.value)}
                      placeholder="AWB123456789"
                      className="w-full px-3 py-2 text-sm font-mono border border-[#E5E5E0]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#0A0A0A] mb-1">
                    Tracking URL (https://)
                  </label>
                  <input
                    type="url"
                    value={editTrackingUrl}
                    onChange={(e) => setEditTrackingUrl(e.target.value)}
                    placeholder="https://track.example.com/..."
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E0]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#0A0A0A] mb-1">
                    Internal Admin Notes
                  </label>
                  <textarea
                    rows={2}
                    value={editAdminNotes}
                    onChange={(e) => setEditAdminNotes(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-[#E5E5E0] resize-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={savingOrder}
                className="w-full py-3 bg-[#0A0A0A] text-white text-sm font-medium hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
              >
                {savingOrder ? 'Saving changes…' : 'Update Order'}
              </button>
            </form>
          </aside>
        </div>
      )}
    </div>
  );
}
