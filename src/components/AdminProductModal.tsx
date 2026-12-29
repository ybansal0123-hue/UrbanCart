import React, { useMemo, useState } from 'react';
import { Trash2, Upload, X } from 'lucide-react';
import {
  MAX_PRODUCT_IMAGES,
  PRODUCT_CATEGORIES,
  calculateShipmentShipping,
  formatINR,
  formatWeight,
  isSafeImageUrl,
  productFormSchema,
  type Product,
  type ProductCategory,
  type ShippingSettings,
} from '../../shared/shipping';
import {
  saveProduct,
  saveProductSourceAdmin,
  uploadProductImage,
} from '../lib/storefrontService';
import { SafeImage } from './SafeImage';

interface AdminProductModalProps {
  existingProduct: Product | null;
  existingSource?: { actualItemName: string; sourceNote: string } | null;
  availableCategories: string[];
  shippingSettings: ShippingSettings;
  onClose: () => void;
  onSaved: () => void;
}

function slugifyId(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  const suffix = Math.random().toString(36).slice(2, 6);
  return `${base || 'product'}-${suffix}`;
}

export function AdminProductModal({
  existingProduct,
  existingSource,
  availableCategories,
  shippingSettings,
  onClose,
  onSaved,
}: AdminProductModalProps) {
  const categoryOptions = useMemo(() => {
    const set = new Set<string>([...PRODUCT_CATEGORIES, ...availableCategories]);
    if (existingProduct?.category) set.add(existingProduct.category);
    return Array.from(set);
  }, [availableCategories, existingProduct?.category]);

  const initialCat = existingProduct?.category || 'Audio';
  const [name, setName] = useState(existingProduct?.name || '');
  const [description, setDescription] = useState(existingProduct?.description || '');
  const [selectedCategory, setSelectedCategory] = useState<string>(
    categoryOptions.includes(initialCat) ? initialCat : '__other__'
  );
  const [customCategory, setCustomCategory] = useState<string>(
    categoryOptions.includes(initialCat) ? '' : initialCat
  );
  const [images, setImages] = useState<string[]>(existingProduct?.images || []);
  const [imageUrlInput, setImageUrlInput] = useState('');
  const [price, setPrice] = useState(String(existingProduct?.price ?? ''));
  const [weightGrams, setWeightGrams] = useState(
    String(existingProduct?.weightGrams ?? '500')
  );
  const [shippingOverride, setShippingOverride] = useState(
    String(existingProduct?.shippingRatePerKgOverride ?? '0')
  );
  const [stock, setStock] = useState(String(existingProduct?.stock ?? '10'));
  const [status, setStatus] = useState<'active' | 'inactive'>(
    existingProduct?.status || 'active'
  );
  const [featured, setFeatured] = useState<boolean>(existingProduct?.featured ?? false);
  const [allowCod, setAllowCod] = useState<boolean>(existingProduct?.allowCod !== false);
  const [actualItemName, setActualItemName] = useState<string>(
    existingSource?.actualItemName || ''
  );
  const [sourceNote, setSourceNote] = useState<string>(existingSource?.sourceNote || '');

  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const productIdRef = useMemo(
    () => existingProduct?.id || slugifyId(name || 'item'),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [existingProduct?.id]
  );

  // Automatic shipping charge preview based on weight & override rate
  const previewShipping = useMemo(
    () =>
      calculateShipmentShipping(
        [
          {
            price: Number(price) || 0,
            weightGrams: Number(weightGrams) || 0,
            quantity: 1,
            shippingRatePerKgOverride: Number(shippingOverride) || 0,
          },
        ],
        {
          ...shippingSettings,
          freeShippingThreshold: 0,
        }
      ),
    [price, weightGrams, shippingOverride, shippingSettings]
  );

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    if (images.length + files.length > MAX_PRODUCT_IMAGES) {
      setErrorMsg(`You can attach up to ${MAX_PRODUCT_IMAGES} images per product.`);
      return;
    }

    setErrorMsg(null);
    setUploading(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of files) {
        const url = await uploadProductImage(productIdRef, file, setUploadProgress);
        uploadedUrls.push(url);
      }
      setImages((prev) => [...prev, ...uploadedUrls].slice(0, MAX_PRODUCT_IMAGES));
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Firebase Storage upload failed. Verify Storage is enabled in your Firebase console.'
      );
    } finally {
      setUploading(false);
      setUploadProgress(0);
      e.target.value = '';
    }
  };

  const handleAddImageUrl = () => {
    const trimmed = imageUrlInput.trim();
    if (!trimmed) return;
    if (!isSafeImageUrl(trimmed)) {
      setErrorMsg('Enter a valid https:// image URL or /src/assets/ path.');
      return;
    }
    if (images.length >= MAX_PRODUCT_IMAGES) {
      setErrorMsg(`Maximum ${MAX_PRODUCT_IMAGES} images allowed.`);
      return;
    }
    setErrorMsg(null);
    setImages((prev) => [...prev, trimmed]);
    setImageUrlInput('');
  };

  const handleRemoveImage = (index: number) => {
    setImages((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const resolvedCategory =
      selectedCategory === '__other__' ? customCategory.trim() : selectedCategory.trim();

    if (selectedCategory === '__other__' && resolvedCategory.length < 2) {
      setErrorMsg('Please write a name for the custom category.');
      return;
    }

    const parsed = productFormSchema.safeParse({
      name,
      description,
      category: resolvedCategory,
      images,
      price: Number(price),
      weightGrams: Number(weightGrams),
      shippingRatePerKgOverride: Number(shippingOverride) || 0,
      stock: Number(stock),
      status,
      featured,
      allowCod,
    });

    if (!parsed.success) {
      setErrorMsg(parsed.error.issues[0]?.message || 'Check product fields and try again.');
      return;
    }

    setSaving(true);
    try {
      const targetId = existingProduct?.id || slugifyId(parsed.data.name);
      await saveProduct(
        targetId,
        {
          ...parsed.data,
          category: parsed.data.category as ProductCategory,
        },
        !existingProduct
      );
      if (actualItemName.trim() || sourceNote.trim() || existingSource) {
        await saveProductSourceAdmin(targetId, actualItemName, sourceNote);
      }
      onSaved();
    } catch (err) {
      let msg = err instanceof Error ? err.message : 'Unable to save product.';
      try {
        const j = JSON.parse(msg) as { error?: string };
        if (j.error) msg = j.error;
      } catch {
        // plain text
      }
      setErrorMsg(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Close modal"
        onClick={onClose}
        className="fixed inset-0 bg-black/45 cursor-default"
      />
      <div className="relative bg-white border border-[#E5E5E0] w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-xl">
        <div className="sticky top-0 bg-white z-10 px-6 py-4 border-b border-[#E5E5E0] flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-[#0A0A0A]">
            {existingProduct ? 'Edit Product' : 'Add New Product'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 text-[#57534E] hover:text-[#0A0A0A] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-5">
          {/* 1. Product Name & 3. Category */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-[#0A0A0A] mb-1.5">
                1. Product Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                placeholder="e.g. Kora Studio Wireless Headphones"
                className="w-full px-3.5 py-2 text-sm border border-[#E5E5E0] focus:border-[#0A0A0A]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#0A0A0A] mb-1.5">
                3. Category
              </label>
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-[#E5E5E0] bg-white cursor-pointer"
              >
                {categoryOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
                <option value="__other__">Other (write custom category)</option>
              </select>
            </div>
          </div>

          {selectedCategory === '__other__' && (
            <div>
              <label className="block text-xs font-medium text-[#0A0A0A] mb-1.5">
                Custom Category Name
              </label>
              <input
                type="text"
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                required
                maxLength={50}
                placeholder="e.g. Footwear, Kitchen, Smart Home"
                className="w-full px-3.5 py-2 text-sm border border-[#0A0A0A] bg-white focus:border-[#0A0A0A]"
              />
            </div>
          )}

          {/* 2. Description */}
          <div>
            <label className="block text-xs font-medium text-[#0A0A0A] mb-1.5">
              2. Product Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              required
              placeholder="Materials, dimensions, included accessories, and key specs"
              className="w-full px-3.5 py-2 text-sm border border-[#E5E5E0] focus:border-[#0A0A0A] resize-none"
            />
          </div>

          {/* 4. Product Images (multi-upload via Firebase Storage) */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <label className="text-xs font-medium text-[#0A0A0A]">
                4. Product Images ({images.length}/{MAX_PRODUCT_IMAGES})
              </label>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#0A0A0A] text-xs font-medium text-[#0A0A0A] hover:bg-[#0A0A0A] hover:text-white transition-colors cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{uploading ? `Uploading ${uploadProgress}%` : 'Upload to Storage'}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  multiple
                  disabled={uploading || images.length >= MAX_PRODUCT_IMAGES}
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={imageUrlInput}
                onChange={(e) => setImageUrlInput(e.target.value)}
                placeholder="Or paste an https:// image URL"
                className="flex-1 px-3 py-2 text-xs border border-[#E5E5E0] focus:border-[#0A0A0A]"
              />
              <button
                type="button"
                onClick={handleAddImageUrl}
                className="px-3.5 py-2 border border-[#E5E5E0] text-xs font-medium hover:border-[#0A0A0A] cursor-pointer"
              >
                Add URL
              </button>
            </div>

            {images.length > 0 && (
              <div className="grid grid-cols-4 gap-3">
                {images.map((url, idx) => (
                  <div key={`${url}-${idx}`} className="relative aspect-[4/3] bg-[#F5F5F3] border border-[#E5E5E0]">
                    <SafeImage src={url} alt={`Product preview ${idx + 1}`} fallbackLabel="" />
                    <button
                      type="button"
                      onClick={() => handleRemoveImage(idx)}
                      aria-label={`Remove image ${idx + 1}`}
                      className="absolute top-1 right-1 p-1 bg-white/90 text-[#0A0A0A] hover:text-[#B91C1C] cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                    {idx === 0 && (
                      <span className="absolute bottom-1 left-1 bg-[#0A0A0A] text-white text-[10px] px-1.5 py-0.5">
                        Primary
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 5. Price, 6. Weight, 7. Shipping Rate Per KG, 8. Stock */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#0A0A0A] mb-1.5">
                5. Price (₹)
              </label>
              <input
                type="number"
                min={1}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm font-mono border border-[#E5E5E0] focus:border-[#0A0A0A]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#0A0A0A] mb-1.5">
                6. Weight (grams)
              </label>
              <input
                type="number"
                min={1}
                value={weightGrams}
                onChange={(e) => setWeightGrams(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm font-mono border border-[#E5E5E0] focus:border-[#0A0A0A]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#0A0A0A] mb-1.5">
                7. Rate / KG (₹)
              </label>
              <input
                type="number"
                min={0}
                value={shippingOverride}
                onChange={(e) => setShippingOverride(e.target.value)}
                placeholder="0 = global"
                className="w-full px-3 py-2 text-sm font-mono border border-[#E5E5E0] focus:border-[#0A0A0A]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#0A0A0A] mb-1.5">
                8. Stock Qty
              </label>
              <input
                type="number"
                min={0}
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm font-mono border border-[#E5E5E0] focus:border-[#0A0A0A]"
              />
            </div>
          </div>

          {/* Auto-calculated Shipping Preview */}
          <div className="border border-[#E5E5E0] bg-[#F7F7F5] p-4 grid grid-cols-3 gap-4 text-xs">
            <div>
              <p className="text-[#57534E]">Billable weight</p>
              <p className="font-mono text-sm font-semibold text-[#0A0A0A] mt-0.5 tabular-nums">
                {formatWeight(previewShipping.billableWeightGrams)}
              </p>
            </div>
            <div>
              <p className="text-[#57534E]">Rate applied</p>
              <p className="font-mono text-sm font-semibold text-[#0A0A0A] mt-0.5 tabular-nums">
                {formatINR(previewShipping.effectiveRatePerKg)}/kg
                {previewShipping.usedProductOverrideRate ? ' (override)' : ' (global)'}
              </p>
            </div>
            <div>
              <p className="text-[#57534E]">Solo shipping preview</p>
              <p className="font-mono text-sm font-semibold text-[#0A0A0A] mt-0.5 tabular-nums">
                {formatINR(previewShipping.shippingCharge)}
              </p>
            </div>
          </div>

          {/* 9. Status, Payment Availability & Featured */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#0A0A0A] mb-1.5">
                9. Product Status
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as 'active' | 'inactive')}
                className="w-full px-3 py-2 text-sm border border-[#E5E5E0] bg-white cursor-pointer"
              >
                <option value="active">Active (Visible on Storefront)</option>
                <option value="inactive">Inactive (Hidden)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#0A0A0A] mb-1.5">
                10. Payment Availability
              </label>
              <select
                value={allowCod ? 'both' : 'online'}
                onChange={(e) => setAllowCod(e.target.value === 'both')}
                className="w-full px-3 py-2 text-sm border border-[#E5E5E0] bg-white cursor-pointer"
              >
                <option value="both">Allow COD &amp; Online Payment (UPI)</option>
                <option value="online">Online Payment Only (COD unavailable)</option>
              </select>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-[#0A0A0A] cursor-pointer">
            <input
              type="checkbox"
              checked={featured}
              onChange={(e) => setFeatured(e.target.checked)}
              className="accent-[#0A0A0A] w-4 h-4"
            />
            <span>Feature on homepage</span>
          </label>

          {/* Private Admin-Only Source / Actual Item Name */}
          <div className="border border-[#E5E5E0] bg-[#F7F7F5] p-4 space-y-3">
            <div>
              <p className="text-xs font-semibold text-[#0A0A0A]">
                11. Actual Item Name / Source (Admin only — hidden from customers)
              </p>
              <p className="text-xs text-[#57534E] mt-0.5">
                Stored in an admin-only Firestore collection so customers can never view your supplier item name or link.
              </p>
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0A0A0A] mb-1">
                Actual item name (where it actually appears)
              </label>
              <input
                type="text"
                maxLength={200}
                value={actualItemName}
                onChange={(e) => setActualItemName(e.target.value)}
                placeholder="e.g. Supplier SKU-442 Matte Wireless Headset"
                className="w-full px-3 py-2 text-sm border border-[#E5E5E0] bg-white focus:border-[#0A0A0A]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#0A0A0A] mb-1">
                Source / supplier note or link (optional)
              </label>
              <input
                type="text"
                maxLength={500}
                value={sourceNote}
                onChange={(e) => setSourceNote(e.target.value)}
                placeholder="e.g. Supplier website, aisle, or product URL"
                className="w-full px-3 py-2 text-xs border border-[#E5E5E0] bg-white focus:border-[#0A0A0A]"
              />
            </div>
          </div>

          {errorMsg && (
            <div className="border border-[#B91C1C]/30 bg-[#FEF2F2] p-3 text-xs text-[#B91C1C]">
              {errorMsg}
            </div>
          )}

          <div className="pt-4 border-t border-[#E5E5E0] flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 border border-[#E5E5E0] text-sm font-medium text-[#0A0A0A] hover:border-[#0A0A0A] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploading}
              className="px-6 py-2.5 bg-[#0A0A0A] text-white text-sm font-medium hover:bg-neutral-800 disabled:opacity-50 cursor-pointer"
            >
              {saving ? 'Saving…' : existingProduct ? 'Save Changes' : 'Create Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
