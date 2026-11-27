"use client";

import React, { useState } from "react";
import { X, Image as ImageIcon, Loader2, Sparkles, Globe, AlertCircle, ArrowRight } from "lucide-react";
import { FileDropzone } from "@/components/ui/file-dropzone";
import { ManualProductModal } from "./manual-product-modal";

interface AddProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (product: any) => void;
}

const MARKETPLACES = [
  { code: "IN", name: "India (amazon.in)", flag: "🇮🇳" },
  { code: "US", name: "United States (amazon.com)", flag: "🇺🇸" },
  { code: "UK", name: "United Kingdom (amazon.co.uk)", flag: "🇬🇧" },
  { code: "DE", name: "Germany (amazon.de)", flag: "🇩🇪" },
  { code: "CA", name: "Canada (amazon.ca)", flag: "🇨🇦" },
  { code: "FR", name: "France (amazon.fr)", flag: "🇫🇷" },
  { code: "ES", name: "Spain (amazon.es)", flag: "🇪🇸" },
  { code: "IT", name: "Italy (amazon.it)", flag: "🇮🇹" },
  { code: "JP", name: "Japan (amazon.co.jp)", flag: "🇯🇵" },
  { code: "AU", name: "Australia (amazon.com.au)", flag: "🇦🇺" },
];

export function AddProductModal({ isOpen, onClose, onSuccess }: AddProductModalProps) {
  const [identifier, setIdentifier] = useState("");
  const [marketplace, setMarketplace] = useState("IN");
  const [showImageDrop, setShowImageDrop] = useState(false);
  const [attachedImages, setAttachedImages] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);

  // Manual modal state
  const [isManualOpen, setIsManualOpen] = useState(false);
  const [manualInitialData, setManualInitialData] = useState<any>(null);

  if (!isOpen && !isManualOpen) return null;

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

  const handleScrapeOrAdd = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!identifier.trim()) {
      setErrorNotice("Please enter an ASIN, product ID, or Amazon URL.");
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
        // Amazon blocked or failed cleanly
        const notice =
          result.message ||
          "Amazon blocked this request. Paste the details manually instead";
        setErrorNotice(notice);

        // Merge any partial data with attached images
        setManualInitialData({
          asin: identifier.trim().length <= 12 ? identifier.trim() : result.partialData?.asin,
          marketplace,
          title: result.partialData?.title || "",
          brand: result.partialData?.brand || "",
          category: result.partialData?.category || "",
          price: result.partialData?.price || "",
          bullets: result.partialData?.bullets || [""],
          description: result.partialData?.description || "",
          sourceImages: [
            ...(result.partialData?.localImagePaths || []),
            ...attachedImages,
          ],
          imagesNotice: result.partialData?.imagesMessage,
        });

        // Open manual form with partial data
        setIsManualOpen(true);
        return;
      }

      // Successful scrape: Let user review and edit scraped data before save
      const scraped = result.data;
      if (scraped.loginWallMessage) {
        setErrorNotice(scraped.loginWallMessage);
      }
      setManualInitialData({
        asin: scraped.asin || (identifier.trim().length <= 12 ? identifier.trim() : undefined),
        marketplace: scraped.marketplace || marketplace,
        title: scraped.title,
        brand: scraped.brand,
        category: scraped.category,
        price: scraped.price,
        rating: scraped.rating,
        reviewCount: scraped.reviewCount,
        ratingBreakdown: scraped.ratingBreakdown,
        customersSay: scraped.customersSay,
        qa: scraped.qa,
        detailedReviews: scraped.detailedReviews,
        bullets: scraped.bullets,
        description: scraped.description,
        reviewsText: scraped.reviewsText,
        sourceImages: [
          ...(scraped.localImagePaths || []),
          ...attachedImages,
        ],
        imagesNotice: scraped.imagesMessage,
      });

      setIsManualOpen(true);
    } catch (err: any) {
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

  const handleOpenManualDirectly = () => {
    setManualInitialData({
      marketplace,
      sourceImages: attachedImages,
    });
    setErrorNotice(null);
    setIsManualOpen(true);
  };

  const handleManualSuccess = (product: any) => {
    setIsManualOpen(false);
    onSuccess(product);
    onClose();
  };

  return (
    <>
      {isOpen && !isManualOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
          <div className="relative w-full max-w-lg rounded-2xl bg-card border border-border p-6 shadow-2xl transition-all">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div>
                <h3 className="text-lg font-bold text-foreground">Add Product</h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Import product details from Amazon or enter them manually.
                </p>
              </div>
              <button
                onClick={onClose}
                className="rounded-full p-1.5 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {errorNotice && (
              <div className="mt-3 flex items-start gap-2.5 rounded-xl border border-warning/30 bg-warning/10 p-3 text-xs text-warning">
                <AlertCircle className="h-4 w-4 shrink-0 text-warning mt-0.5" />
                <p className="font-medium">{errorNotice}</p>
              </div>
            )}

            {/* Input Row */}
            <form onSubmit={handleScrapeOrAdd} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
                  Amazon ASIN, Walmart ID or product URL
                </label>
                <div className="flex items-center rounded-xl border border-border bg-card px-2 py-1 shadow-xs focus-within:border-primary focus-within:ring-1 focus-within:ring-primary">
                  {/* Image upload icon button */}
                  <button
                    type="button"
                    onClick={() => setShowImageDrop(!showImageDrop)}
                    title="Upload product image"
                    className={`rounded-lg p-2 transition-colors ${
                      showImageDrop || attachedImages.length > 0
                        ? "bg-primary/10 text-primary"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    }`}
                  >
                    <ImageIcon className="h-4 w-4" />
                  </button>

                  {/* Main Input */}
                  <input
                    type="text"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="e.g. B08N5WRWNW or https://amazon.in/dp/..."
                    className="flex-1 border-none bg-transparent px-2.5 py-1.5 text-sm text-foreground placeholder:text-muted-foreground/60 focus:outline-none"
                    disabled={loading}
                  />

                  {/* Marketplace Dropdown */}
                  <div className="flex items-center border-l border-border pl-2">
                    <select
                      value={marketplace}
                      onChange={(e) => setMarketplace(e.target.value)}
                      disabled={loading}
                      aria-label="Select Marketplace"
                      className="rounded-lg bg-muted px-2 py-1 text-xs font-semibold text-foreground border border-border hover:bg-muted/80 focus:outline-none"
                    >
                      {MARKETPLACES.map((m) => (
                        <option key={m.code} value={m.code}>
                          {m.code}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Optional Image Dropzone toggle */}
              {showImageDrop && (
                <div className="rounded-xl border border-dashed border-border p-3 bg-muted/30">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-medium text-muted-foreground">
                      Product Photos ({attachedImages.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowImageDrop(false)}
                      className="text-xs text-muted-foreground hover:text-foreground"
                    >
                      Hide
                    </button>
                  </div>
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
                    label="Attach photos (optional)"
                  />
                </div>
              )}

              {/* Add product button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-primary py-2.5 text-sm font-semibold text-primary-foreground shadow-xs hover:bg-primary-hover disabled:opacity-50 transition-colors"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Fetching product details...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Add product
                  </>
                )}
              </button>
            </form>

            {/* "or" divider */}
            <div className="relative my-5">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-border" />
              </div>
              <div className="relative flex justify-center text-xs uppercase">
                <span className="bg-card px-3 text-muted-foreground font-medium">or</span>
              </div>
            </div>

            {/* Add Product Details manually */}
            <button
              type="button"
              onClick={handleOpenManualDirectly}
              className="w-full rounded-full border border-border bg-card py-2.5 text-sm font-medium text-foreground hover:bg-muted transition-colors"
            >
              Add Product Details manually
            </button>
          </div>
        </div>
      )}

      {/* Manual Product Intake Form Modal */}
      <ManualProductModal
        isOpen={isManualOpen}
        onClose={() => {
          setIsManualOpen(false);
          onClose();
        }}
        onSuccess={handleManualSuccess}
        initialData={manualInitialData}
        blockedNotice={errorNotice}
      />
    </>
  );
}
