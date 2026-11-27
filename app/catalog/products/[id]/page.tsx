"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronRight,
  Package,
  Edit2,
  Sparkles,
  ExternalLink,
  Layers,
  ArrowLeft,
  Image as ImageIcon,
} from "lucide-react";
import { ReviewsPanel } from "@/components/reviews/reviews-panel";
import { ManualProductModal } from "@/components/products/manual-product-modal";
import { ProductPhotosPanel } from "@/components/products/product-photos-panel";

export default function ProductDetailPage({ params }: { params: { id: string } }) {
  const router = useRouter();
  const [product, setProduct] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [isEditOpen, setIsEditOpen] = useState(false);

  const loadProduct = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/products/${params.id}`);
      if (res.ok) {
        const data = await res.json();
        setProduct(data);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProduct();
  }, [params.id]);

  const handleCreateListing = async () => {
    if (!product) return;
    try {
      const res = await fetch("/api/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          platform: "amazon",
          marketplace: product.marketplace || "IN",
        }),
      });
      if (res.ok) {
        const listing = await res.json();
        router.push(`/listings/${listing.id}`);
      }
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background p-8 flex items-center justify-center">
        <div className="text-center text-xs text-muted-foreground font-semibold animate-pulse">
          Loading product details...
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="min-h-screen bg-background p-8">
        <div className="mx-auto max-w-4xl py-12 text-center space-y-4">
          <Package className="h-12 w-12 text-muted-foreground/40 mx-auto" />
          <h2 className="text-lg font-bold text-foreground">Product Not Found</h2>
          <Link
            href="/catalog/products"
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-xs font-semibold text-primary-foreground shadow-xs hover:bg-primary-hover transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Products
          </Link>
        </div>
      </div>
    );
  }

  let photos: string[] = [];
  try {
    if (product.sourceImagesJson) photos = JSON.parse(product.sourceImagesJson);
  } catch {}

  let bullets: string[] = [];
  try {
    if (product.bulletsJson) bullets = JSON.parse(product.bulletsJson);
  } catch {}

  return (
    <div className="min-h-screen bg-background p-8">
      <div className="mx-auto max-w-5xl py-4 space-y-8">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Link href="/catalog/products" className="hover:text-foreground transition-colors">
            Products Catalog
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="font-semibold text-foreground line-clamp-1">{product.title}</span>
        </div>

        {/* Product Overview Card */}
        <div className="rounded-2xl border border-border bg-card p-6 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6">
            <div className="flex items-start gap-5">
              {/* Main Photo Thumbnail - with image review neutral backdrop */}
              <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl image-review-backdrop border border-neutral-backdrop-border flex items-center justify-center">
                {photos[0] ? (
                  <img
                    src={photos[0]}
                    alt={product.title}
                    className="h-full w-full object-contain p-1.5"
                  />
                ) : (
                  <ImageIcon className="h-8 w-8 text-muted-foreground/40" />
                )}
                {photos.length > 1 && (
                  <span className="absolute bottom-1 right-1 rounded-full bg-black/60 px-1.5 py-0.5 text-[9px] font-medium text-white backdrop-blur-xs">
                    +{photos.length - 1}
                  </span>
                )}
              </div>

              {/* Product Info */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="rounded-full bg-primary/10 text-primary font-mono font-bold px-2.5 py-0.5 border border-primary/20">
                    {product.asin || "MANUAL SKU"}
                  </span>
                  <span className="rounded-full bg-muted text-muted-foreground font-semibold px-2 py-0.5 border border-border">
                    {product.marketplace || "IN"}
                  </span>
                  {product.price && (
                    <span className="font-bold text-foreground">{product.price}</span>
                  )}
                </div>

                <h1 className="text-xl font-bold tracking-tight text-foreground leading-snug">
                  {product.title}
                </h1>

                {product.category && (
                  <p className="text-xs text-muted-foreground">{product.category}</p>
                )}
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsEditOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted shadow-xs transition-colors"
              >
                <Edit2 className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Edit Product</span>
              </button>

              <button
                type="button"
                onClick={handleCreateListing}
                className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-xs font-semibold text-primary-foreground shadow-xs hover:bg-primary-hover transition-colors"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Create Listing</span>
              </button>
            </div>
          </div>

          {/* Key Bullets Accordion / Preview */}
          {bullets.length > 0 && (
            <div className="pt-4 border-t border-border space-y-2">
              <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">
                Key Product Features ({bullets.length} Bullets)
              </span>
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-2 text-xs text-foreground">
                {bullets.map((b, i) => (
                  <li key={i} className="flex items-start gap-2 bg-muted/60 rounded-xl p-2.5 border border-border">
                    <span className="font-bold text-muted-foreground shrink-0">{i + 1}.</span>
                    <span className="line-clamp-2">{b}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Product Photos & Gallery Panel */}
        <ProductPhotosPanel
          productId={product.id}
          asin={product.asin}
          initialPhotos={photos}
          onPhotosUpdated={loadProduct}
        />

        {/* Full Interactive Reviews Panel */}
        <ReviewsPanel
          productId={product.id}
          asin={product.asin}
          marketplace={product.marketplace}
          onReviewsUpdated={loadProduct}
        />

        {/* Edit Modal */}
        <ManualProductModal
          isOpen={isEditOpen}
          onClose={() => setIsEditOpen(false)}
          onSuccess={(saved) => {
            loadProduct();
          }}
          initialData={{
            id: product.id,
            title: product.title,
            asin: product.asin,
            marketplace: product.marketplace || "IN",
            price: product.price,
            category: product.category,
            bullets,
            description: product.description,
            reviewsText: product.reviewsText,
            sourceImages: photos,
          }}
        />
      </div>
    </div>
  );
}
