"use client";

import React, { useState, useEffect } from "react";
import { X, Plus, Trash2, Loader2, Sparkles, AlertCircle, Info } from "lucide-react";
import { FileDropzone } from "@/components/ui/file-dropzone";
import { useAppShell } from "@/components/layout/app-shell-context";

interface ManualProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (product: any) => void;
  initialData?: {
    id?: string;
    title?: string;
    brand?: string;
    category?: string;
    price?: string;
    bullets?: string[];
    description?: string;
    sourceImages?: string[];
    reviewsText?: string;
    asin?: string;
    marketplace?: string;
    rating?: number | null;
    reviewCount?: number | null;
    ratingBreakdown?: any;
    customersSay?: string | null;
    qa?: any[];
    detailedReviews?: any[];
    imagesNotice?: string | null;
  } | null;
  blockedNotice?: string | null;
}

export function ManualProductModal({
  isOpen,
  onClose,
  onSuccess,
  initialData,
  blockedNotice,
}: ManualProductModalProps) {
  const { activeBrandId, activeBrand } = useAppShell();
  const [title, setTitle] = useState("");
  const [brand, setBrand] = useState("");
  const [category, setCategory] = useState("");
  const [price, setPrice] = useState("");
  const [asin, setAsin] = useState("");
  const [marketplace, setMarketplace] = useState("IN");
  const [bullets, setBullets] = useState<string[]>([""]);
  const [description, setDescription] = useState("");
  const [reviewsText, setReviewsText] = useState("");
  const [photos, setPhotos] = useState<string[]>([]);
  const [imagesNotice, setImagesNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (initialData) {
      setTitle(initialData.title || "");
      setBrand(initialData.brand || activeBrand || "");
      setCategory(initialData.category || "");
      setPrice(initialData.price || "");
      setAsin(initialData.asin || "");
      setMarketplace(initialData.marketplace || "IN");
      setBullets(
        initialData.bullets && initialData.bullets.length > 0
          ? initialData.bullets
          : [""]
      );
      setDescription(initialData.description || "");
      setReviewsText(initialData.reviewsText || "");
      setPhotos(initialData.sourceImages || []);
      setImagesNotice(initialData.imagesNotice || null);
    } else {
      setTitle("");
      setBrand(activeBrand || "");
      setCategory("");
      setPrice("");
      setAsin("");
      setMarketplace("IN");
      setBullets([""]);
      setDescription("");
      setReviewsText("");
      setPhotos([]);
      setImagesNotice(null);
    }
    setError(null);
  }, [initialData, activeBrand, isOpen]);

  if (!isOpen) return null;

  const handleUploadPhotos = async (files: File[]) => {
    if (files.length === 0) return;
    try {
      const formData = new FormData();
      files.forEach((f) => formData.append("file", f));
      formData.append("folder", "products");

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (res.ok && data.files) {
        const newUrls = data.files.map((f: any) => f.url);
        setPhotos((prev) => Array.from(new Set([...prev, ...newUrls])).slice(0, 9));
      } else if (res.ok && data.url) {
        setPhotos((prev) => Array.from(new Set([...prev, data.url])).slice(0, 9));
      }
    } catch (err: any) {
      console.error("Failed to upload photos:", err);
    }
  };

  const handleAddBullet = () => {
    setBullets([...bullets, ""]);
  };

  const handleUpdateBullet = (index: number, val: string) => {
    const updated = [...bullets];
    updated[index] = val;
    setBullets(updated);
  };

  const handleRemoveBullet = (index: number) => {
    if (bullets.length === 1) {
      setBullets([""]);
    } else {
      setBullets(bullets.filter((_, i) => i !== index));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError("Product title is required.");
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const filteredBullets = bullets.map((b) => b.trim()).filter(Boolean);
      const payload = {
        brandId: activeBrandId || null,
        title: title.trim(),
        asin: asin.trim() || null,
        marketplace,
        brand: brand.trim() || null,
        category: category.trim() || null,
        price: price.trim() || null,
        rating: initialData?.rating,
        reviewCount: initialData?.reviewCount,
        ratingBreakdown: initialData?.ratingBreakdown,
        customersSay: initialData?.customersSay,
        qa: initialData?.qa,
        detailedReviews: initialData?.detailedReviews,
        bullets: filteredBullets,
        description: description.trim() || null,
        reviewsText: reviewsText.trim() || null,
        sourceImages: photos,
        sourceType: initialData?.asin ? "scraper" : "manual",
      };

      const endpoint = initialData?.id
        ? `/api/products/${initialData.id}`
        : "/api/products";
      const method = initialData?.id ? "PUT" : "POST";

      const res = await fetch(endpoint, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || "Failed to save product");
      }

      const saved = await res.json();
      onSuccess(saved);
      onClose();
    } catch (err: any) {
      setError(err.message || "An error occurred");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs overflow-y-auto">
      <div className="relative my-8 w-full max-w-3xl rounded-2xl bg-card border border-border p-6 shadow-2xl transition-all max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-border pb-4">
          <div>
            <h2 className="text-xl font-bold text-foreground">
              {initialData?.id ? "Edit Product Details" : "Add Product Details Manually"}
            </h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Enter your product information and upload up to 9 photos for AI generation.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Blocked Notice Alert */}
        {blockedNotice && (
          <div className="mt-4 flex items-start gap-3 rounded-xl border border-warning/30 bg-warning/10 p-3.5 text-warning">
            <AlertCircle className="h-5 w-5 shrink-0 text-warning mt-0.5" />
            <div className="text-xs">
              <p className="font-semibold text-warning">{blockedNotice}</p>
              <p className="text-warning/80 mt-0.5">
                Any partial information detected has been pre-filled below. You can complete the remaining details manually.
              </p>
            </div>
          </div>
        )}

        {/* Scrollable Form Content */}
        <form onSubmit={handleSave} className="flex-1 overflow-y-auto py-4 space-y-5 pr-1">
          {error && (
            <div className="rounded-xl border border-destructive/30 bg-destructive/10 p-3 text-xs text-destructive">
              {error}
            </div>
          )}

          {/* Title */}
          <div>
            <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
              Product Title <span className="text-destructive">*</span>
            </label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Example Brand Organic Face Creamonial Grade (100g)"
              required
              className="w-full rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          {/* Row: Brand, Category, Price, ASIN */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
                Brand Name
              </label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="Brand name"
                className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
                Category
              </label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="e.g. Grocery & Gourmet"
                className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
                Price
              </label>
              <input
                type="text"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="e.g. $24.99 or ₹999"
                className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
                ASIN / ID
              </label>
              <input
                type="text"
                value={asin}
                onChange={(e) => setAsin(e.target.value)}
                placeholder="B0XXXXXXXX"
                className="w-full rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          </div>

          {/* Key Bullet Points */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Key Features / Bullet Points ({bullets.filter((b) => b.trim()).length})
              </label>
              <button
                type="button"
                onClick={handleAddBullet}
                className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
              >
                <Plus className="h-3.5 w-3.5" /> Add bullet
              </button>
            </div>
            <div className="space-y-2">
              {bullets.map((b, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="text-xs font-medium text-muted-foreground/60 w-4">{idx + 1}.</span>
                  <input
                    type="text"
                    value={b}
                    onChange={(e) => handleUpdateBullet(idx, e.target.value)}
                    placeholder={`Feature / benefit point ${idx + 1}`}
                    className="flex-1 rounded-xl border border-border bg-card px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveBullet(idx)}
                    className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted hover:text-destructive transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
              Product Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Full product description, specs, ingredients, or usage instructions..."
              className="w-full rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          {/* Photos (FileDropzone up to 9 photos) */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                Product Photos ({photos.length} / 9)
              </label>
            </div>
            {imagesNotice && (
              <div className="mb-2.5 rounded-xl bg-warning/10 border border-warning/30 p-2.5 text-xs text-warning flex items-start gap-2">
                <Info className="h-4 w-4 shrink-0 text-warning mt-0.5" />
                <span>{imagesNotice}</span>
              </div>
            )}
            {photos.length > 0 && (
              <div className="mb-3 flex flex-wrap gap-2">
                {photos.map((url, i) => (
                  <div key={i} className="group relative h-16 w-16 rounded-xl border border-neutral-backdrop-border image-review-backdrop overflow-hidden">
                    <img src={url} alt="" className="h-full w-full object-contain p-1" />
                    <button
                      type="button"
                      onClick={() => setPhotos(photos.filter((_, idx) => idx !== i))}
                      className="absolute inset-0 bg-black/40 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            <FileDropzone
              accept="image/png, image/jpeg, image/webp"
              maxFiles={9}
              multiple
              onFilesChange={handleUploadPhotos}
              label="Drop up to 9 product photos here (drag & drop, click to browse, or paste image with Ctrl+V)"
            />
          </div>

          {/* Customer Reviews Paste Box */}
          <div>
            <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
              Paste Customer Reviews (Optional for Voice of Customer Analysis)
            </label>
            <textarea
              rows={3}
              value={reviewsText}
              onChange={(e) => setReviewsText(e.target.value)}
              placeholder="Paste actual customer feedback, top reviews, praise or complaints here. The AI will extract customer voice and objections."
              className="w-full rounded-xl border border-border bg-card px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
        </form>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-5 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2 text-sm font-medium text-primary-foreground shadow-xs hover:bg-primary-hover disabled:opacity-50 transition-colors"
          >
            {saving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Save Product
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
