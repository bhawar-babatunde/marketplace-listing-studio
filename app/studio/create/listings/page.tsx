"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ChevronRight,
  ImageIcon,
  Plus,
  Sparkles,
  Loader2,
  Package,
  Check,
  AlertCircle,
  ArrowRight,
} from "lucide-react";
import { useAppShell } from "@/components/layout/app-shell-context";
import { FileDropzone } from "@/components/ui/file-dropzone";
import { ManualProductModal } from "@/components/products/manual-product-modal";

const PLATFORMS = [
  { id: "amazon", name: "Amazon", logo: "📦", active: true },
  { id: "shopify", name: "Shopify", logo: "🛍️", active: true },
  { id: "tiktok_shop", name: "TikTok Shop", logo: "🎵", active: true },
  { id: "walmart", name: "Walmart", logo: "🔵", active: true },
];

const MARKETPLACES = [
  { code: "IN", name: "India (IN)" },
  { code: "US", name: "United States (US)" },
  { code: "UK", name: "United Kingdom (UK)" },
  { code: "DE", name: "Germany (DE)" },
  { code: "CA", name: "Canada (CA)" },
  { code: "FR", name: "France (FR)" },
  { code: "ES", name: "Spain (ES)" },
  { code: "IT", name: "Italy (IT)" },
  { code: "JP", name: "Japan (JP)" },
  { code: "AU", name: "Australia (AU)" },
];

function ListingsFlowContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { activeBrandId, activeBrand } = useAppShell();

  const [platform, setPlatform] = useState("amazon");
  const [identifier, setIdentifier] = useState("");
  const [marketplace, setMarketplace] = useState("IN");
  const [showImageDrop, setShowImageDrop] = useState(false);
  const [attachedImages, setAttachedImages] = useState<string[]>([]);
  const [catalogProducts, setCatalogProducts] = useState<any[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  // Manual modal
  const [isManualOpen, setIsManualOpen] = useState(false);
  const [manualInitialData, setManualInitialData] = useState<any>(null);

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
        setAttachedImages((prev) => Array.from(new Set([...prev, ...newUrls])).slice(0, 9));
      } else if (res.ok && data.url) {
        setAttachedImages((prev) => Array.from(new Set([...prev, data.url])).slice(0, 9));
      }
    } catch (err: any) {
      console.error("Failed to upload photos:", err);
    }
  };

  useEffect(() => {
    const p = searchParams.get("platform");
    if (p && PLATFORMS.some((pl) => pl.id === p)) {
      setPlatform(p);
    }
  }, [searchParams]);

  useEffect(() => {
    // Load existing catalog products
    const loadProducts = async () => {
      try {
        const url = activeBrandId
          ? `/api/products?brandId=${activeBrandId}`
          : "/api/products";
        const res = await fetch(url);
        if (res.ok) {
          const data = await res.json();
          setCatalogProducts(data);
        }
      } catch {
        // ignore
      }
    };
    loadProducts();
  }, [activeBrandId]);

  const handleCreateDraftAndRedirect = async (productId: string) => {
    try {
      const res = await fetch("/api/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          platform,
          marketplace,
        }),
      });

      if (res.ok) {
        const listing = await res.json();
        router.push(`/listings/${listing.id}`);
      } else {
        const err = await res.json();
        setErrorNotice(err.error || "Failed to create draft listing");
      }
    } catch (err: any) {
      setErrorNotice(err.message || "Failed to create draft listing");
    }
  };

  const handleContinueWithInput = async (e: React.FormEvent) => {
    e.preventDefault();

    // If an existing product was selected
    if (selectedProductId) {
      setLoading(true);
      await handleCreateDraftAndRedirect(selectedProductId);
      setLoading(false);
      return;
    }

    if (!identifier.trim() && attachedImages.length === 0) {
      setErrorNotice("Please enter an ASIN, product URL, or upload product images.");
      return;
    }

    // If only images and no identifier, open manual modal to give title and save
    if (!identifier.trim() && attachedImages.length > 0) {
      setManualInitialData({
        sourceImages: attachedImages,
        marketplace,
      });
      setIsManualOpen(true);
      return;
    }

    setLoading(true);
    setErrorNotice(null);

    try {
      const res = await fetch("/api/products/scrape", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: identifier.trim(),
          marketplace,
        }),
      });

      const result = await res.json();

      if (!result.success || result.blocked) {
        // Blocked or failed cleanly
        setErrorNotice(
          result.message ||
            "Amazon blocked this request. Paste the details manually instead"
        );
        setManualInitialData({
          asin: identifier.trim().length <= 12 ? identifier.trim() : result.partialData?.asin,
          marketplace,
          title: result.partialData?.title || "",
          brand: result.partialData?.brand || activeBrand || "",
          category: result.partialData?.category || "",
          price: result.partialData?.price || "",
          bullets: result.partialData?.bullets || [""],
          description: result.partialData?.description || "",
          sourceImages: [
            ...(result.partialData?.localImagePaths || []),
            ...attachedImages,
          ],
        });
        setIsManualOpen(true);
        return;
      }

      // Successful scrape: save product or let user review in manual modal
      const scraped = result.data;
      setManualInitialData({
        asin: scraped.asin,
        marketplace: scraped.marketplace || marketplace,
        title: scraped.title,
        brand: scraped.brand || activeBrand,
        category: scraped.category,
        price: scraped.price,
        bullets: scraped.bullets,
        description: scraped.description,
        reviewsText: scraped.reviewsText,
        sourceImages: [
          ...(scraped.localImagePaths || []),
          ...attachedImages,
        ],
      });
      setIsManualOpen(true);
    } catch {
      setErrorNotice(
        "Amazon blocked this request. Paste the details manually instead"
      );
      setManualInitialData({
        asin: identifier.trim().length <= 12 ? identifier.trim() : undefined,
        marketplace,
        sourceImages: attachedImages,
      });
      setIsManualOpen(true);
    } finally {
      setLoading(false);
    }
  };

  const handleManualSaved = async (savedProduct: any) => {
    setIsManualOpen(false);
    await handleCreateDraftAndRedirect(savedProduct.id);
  };

  const currentPlatformName =
    PLATFORMS.find((p) => p.id === platform)?.name || "Amazon";

  return (
    <div className="min-h-screen bg-background p-8">
      <div className="mx-auto max-w-4xl py-4">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-muted-foreground mb-6">
          <Link href="/studio/create" className="hover:text-foreground transition-colors">
            Listings
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="font-semibold text-foreground">{currentPlatformName}</span>
        </div>

        {/* Platform Picker Pills */}
        <div className="mb-8">
          <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
            Target Platform
          </label>
          <div className="flex flex-wrap gap-2">
            {PLATFORMS.map((p) => (
              <button
                key={p.id}
                onClick={() => setPlatform(p.id)}
                className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-all ${
                  platform === p.id
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : "border border-border bg-card text-foreground hover:bg-muted"
                }`}
              >
                <span>{p.logo}</span>
                <span>{p.name}</span>
                {platform === p.id && <Check className="h-3.5 w-3.5 text-primary-foreground" />}
              </button>
            ))}
          </div>
        </div>

        {/* Main Section Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Which product to generate for?
          </h1>
          <p className="mt-1 text-xs text-muted-foreground">
            Paste an Amazon ASIN or URL, upload reference photos, or add details manually.
          </p>
        </div>

        {/* Blocked or Error Alert */}
        {errorNotice && (
          <div className="mb-6 flex items-start gap-3 rounded-2xl border border-warning/30 bg-warning/10 p-4 text-xs text-warning">
            <AlertCircle className="h-5 w-5 shrink-0 text-warning mt-0.5" />
            <div>
              <p className="font-semibold text-warning">{errorNotice}</p>
              <p className="text-warning/80 mt-0.5">
                Paste the details into the manual form instead.
              </p>
            </div>
          </div>
        )}

        {/* Primary Input Card */}
        <div className="rounded-2xl border border-border bg-card p-6 shadow-xs">
          <form onSubmit={handleContinueWithInput} className="space-y-4">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              {/* "Add images (Recommended)" pill button */}
              <button
                type="button"
                onClick={() => setShowImageDrop(!showImageDrop)}
                className={`inline-flex items-center justify-center gap-2 rounded-full border px-4 py-2.5 text-xs font-semibold transition-colors ${
                  showImageDrop || attachedImages.length > 0
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-border bg-card text-foreground hover:bg-muted"
                }`}
              >
                <ImageIcon className="h-4 w-4" />
                <span>
                  Add images {attachedImages.length > 0 ? `(${attachedImages.length})` : "(Recommended)"}
                </span>
              </button>

              {/* ASIN / URL Input + Country Selector */}
              <div className="flex flex-1 items-center rounded-full border border-border bg-card px-3 py-1 shadow-xs focus-within:border-primary focus-within:ring-1 focus-within:ring-primary">
                <input
                  type="text"
                  value={identifier}
                  onChange={(e) => {
                    setIdentifier(e.target.value);
                    setSelectedProductId(null);
                  }}
                  placeholder="Amazon ASIN, Walmart ID or product URL"
                  className="flex-1 border-none bg-transparent px-2 text-xs text-foreground placeholder:text-muted-foreground/60 focus:outline-none"
                  disabled={loading}
                />
                <select
                  value={marketplace}
                  onChange={(e) => setMarketplace(e.target.value)}
                  disabled={loading}
                  aria-label="Select marketplace"
                  className="rounded-full bg-muted border border-border px-2.5 py-1 text-xs font-bold text-foreground hover:bg-muted/80 focus:outline-none"
                >
                  {MARKETPLACES.map((m) => (
                    <option key={m.code} value={m.code}>
                      {m.code}
                    </option>
                  ))}
                </select>
              </div>

              {/* Continue button */}
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-6 py-2.5 text-xs font-semibold text-primary-foreground shadow-xs hover:bg-primary-hover disabled:opacity-50 transition-colors"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Checking...
                  </>
                ) : (
                  <>
                    Continue
                    <ArrowRight className="h-3.5 w-3.5" />
                  </>
                )}
              </button>
            </div>

            {/* Expandable Image Dropzone */}
            {showImageDrop && (
              <div className="pt-3 border-t border-border">
                {attachedImages.length > 0 && (
                  <div className="mb-3 flex flex-wrap gap-2">
                    {attachedImages.map((url, i) => (
                      <div key={i} className="relative h-12 w-12 rounded-lg border border-neutral-backdrop-border image-review-backdrop overflow-hidden">
                        <img src={url} alt="" className="h-full w-full object-contain p-0.5" />
                      </div>
                    ))}
                  </div>
                )}
                <FileDropzone
                  accept="image/png, image/jpeg, image/webp"
                  maxFiles={9}
                  multiple
                  onFilesChange={handleUploadPhotos}
                  label="Drop product reference photos here (up to 9 photos)"
                />
              </div>
            )}
          </form>
        </div>

        {/* "or" divider line */}
        <div className="relative my-8">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-border" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-background px-4 font-semibold text-muted-foreground">or</span>
          </div>
        </div>

        {/* Card: Add a new product manually */}
        <button
          type="button"
          onClick={() => {
            setManualInitialData({
              marketplace,
              sourceImages: attachedImages,
            });
            setIsManualOpen(true);
          }}
          className="w-full group flex items-center justify-between rounded-2xl border border-border bg-card p-6 shadow-xs transition-all hover:border-primary/40 hover:shadow-md text-left"
        >
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Plus className="h-6 w-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-foreground group-hover:text-primary transition-colors">
                Add a new product
              </h3>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Not listed on Amazon? Add its photo and details manually.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1 text-xs font-semibold text-primary">
            <span>Open form</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </div>
        </button>

        {/* Existing Products from Catalog */}
        {catalogProducts.length > 0 && (
          <div className="mt-10">
            <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">
              Or pick an existing product from your catalog
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {catalogProducts.map((p) => {
                let img: string | null = null;
                try {
                  if (p.sourceImagesJson) img = JSON.parse(p.sourceImagesJson)[0];
                } catch {
                  // ignore
                }
                const isSelected = selectedProductId === p.id;
                return (
                  <div
                    key={p.id}
                    onClick={() => {
                      setSelectedProductId(p.id);
                      setIdentifier(p.asin || p.title);
                    }}
                    className={`cursor-pointer flex items-center justify-between rounded-xl border p-3.5 transition-all ${
                      isSelected
                        ? "border-primary bg-primary/5 shadow-xs"
                        : "border-border bg-card hover:border-muted-foreground/40"
                    }`}
                  >
                    <div className="flex items-center gap-3 overflow-hidden">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg image-review-backdrop border border-neutral-backdrop-border overflow-hidden">
                        {img ? (
                          <img src={img} alt="" className="h-full w-full object-contain p-1" />
                        ) : (
                          <Package className="h-5 w-5 text-muted-foreground/40" />
                        )}
                      </div>
                      <div className="overflow-hidden">
                        <p className="font-semibold text-foreground text-xs truncate">
                          {p.title}
                        </p>
                        <p className="text-[11px] text-muted-foreground">
                          {p.asin || "Manual product"} • {p.marketplace || "IN"}
                        </p>
                      </div>
                    </div>
                    {isSelected && (
                      <div className="shrink-0 h-5 w-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center">
                        <Check className="h-3 w-3" />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Manual Product Intake Modal */}
      <ManualProductModal
        isOpen={isManualOpen}
        onClose={() => setIsManualOpen(false)}
        onSuccess={handleManualSaved}
        initialData={manualInitialData}
        blockedNotice={errorNotice}
      />
    </div>
  );
}

export default function ListingsFlowPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex h-96 items-center justify-center bg-background">
          <div className="flex flex-col items-center gap-2">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
            <span className="text-xs text-muted-foreground">Loading Listing Creator...</span>
          </div>
        </div>
      }
    >
      <ListingsFlowContent />
    </React.Suspense>
  );
}
