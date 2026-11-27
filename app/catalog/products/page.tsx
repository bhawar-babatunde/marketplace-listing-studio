"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Package,
  Search,
  Filter,
  ArrowUpDown,
  Plus,
  ChevronDown,
  Sparkles,
  ExternalLink,
  Edit2,
  Trash2,
  Layers,
  Image as ImageIcon,
  MessageSquare,
} from "lucide-react";
import { useAppShell } from "@/components/layout/app-shell-context";
import { AddProductModal } from "@/components/products/add-product-modal";
import { ManualProductModal } from "@/components/products/manual-product-modal";

interface ProductItem {
  id: string;
  brandId: string | null;
  title: string;
  asin?: string | null;
  marketplace?: string | null;
  price?: string | null;
  category?: string | null;
  bulletsJson?: string | null;
  description?: string | null;
  sourceImagesJson?: string | null;
  reviewsText?: string | null;
  createdAt: string;
}

export default function ProductsPage() {
  const router = useRouter();
  const { activeBrandId, activeBrand } = useAppShell();
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<"newest" | "title" | "price">("newest");
  const [filterMarketplace, setFilterMarketplace] = useState<string>("ALL");

  // Modals
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isManualOpen, setIsManualOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<any>(null);
  const [showAddMenu, setShowAddMenu] = useState(false);

  const loadProducts = async () => {
    try {
      setLoading(true);
      const url = activeBrandId
        ? `/api/products?brandId=${activeBrandId}`
        : "/api/products";
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setProducts(data);
      }
    } catch (err) {
      console.error("Failed to load products:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, [activeBrandId]);

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Are you sure you want to delete this product?")) return;
    try {
      const res = await fetch(`/api/products/${id}`, { method: "DELETE" });
      if (res.ok) {
        setProducts((prev) => prev.filter((p) => p.id !== id));
      }
    } catch (err) {
      console.error("Delete failed:", err);
    }
  };

  const handleCreateListingForProduct = async (product: ProductItem, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      const res = await fetch("/api/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: product.id,
          platform: "amazon",
          marketplace: product.marketplace || "IN",
          language: "en",
        }),
      });
      if (res.ok) {
        const listing = await res.json();
        router.push(`/listings/${listing.id}`);
      }
    } catch (err) {
      console.error("Failed to create listing:", err);
    }
  };

  const filteredProducts = products
    .filter((p) => {
      if (filterMarketplace !== "ALL" && p.marketplace !== filterMarketplace) return false;
      if (!search) return true;
      const q = search.toLowerCase();
      return (
        p.title.toLowerCase().includes(q) ||
        (p.asin && p.asin.toLowerCase().includes(q)) ||
        (p.category && p.category.toLowerCase().includes(q))
      );
    })
    .sort((a, b) => {
      if (sortBy === "title") return a.title.localeCompare(b.title);
      if (sortBy === "price") {
        const pA = parseFloat(a.price?.replace(/[^0-9.]/g, "") || "0");
        const pB = parseFloat(b.price?.replace(/[^0-9.]/g, "") || "0");
        return pB - pA;
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });

  return (
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-7xl">
        {/* Header Bar */}
        <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-foreground">Products</h1>
              <span className="rounded-full bg-surface-muted px-3 py-1 text-xs font-semibold text-muted-foreground border border-border">
                {products.length} {products.length === 1 ? "product" : "products"}
              </span>
            </div>
            <p className="text-sm text-muted-foreground mt-0.5">
              Manage your product catalog and generate Amazon listings.
            </p>
          </div>

          {/* Controls: Search, Filter, Sort, Add Product */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Search Input */}
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search products..."
                className="w-48 sm:w-64 rounded-full border border-border bg-surface py-1.5 pl-9 pr-3 text-xs text-foreground shadow-xs placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>

            {/* Marketplace Filter */}
            <div className="relative">
              <select
                value={filterMarketplace}
                onChange={(e) => setFilterMarketplace(e.target.value)}
                aria-label="Filter by marketplace"
                className="rounded-full border border-border bg-surface py-1.5 px-3 text-xs font-medium text-foreground shadow-xs hover:bg-surface-hover focus:outline-none"
              >
                <option value="ALL">All Markets</option>
                <option value="IN">India (IN)</option>
                <option value="US">US (COM)</option>
                <option value="UK">UK (CO.UK)</option>
                <option value="DE">Germany (DE)</option>
                <option value="CA">Canada (CA)</option>
              </select>
            </div>

            {/* Sort Dropdown */}
            <div className="relative">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                aria-label="Sort products by"
                className="rounded-full border border-border bg-surface py-1.5 px-3 text-xs font-medium text-foreground shadow-xs hover:bg-surface-hover focus:outline-none"
              >
                <option value="newest">Newest first</option>
                <option value="title">Title A-Z</option>
                <option value="price">Price (High to Low)</option>
              </select>
            </div>

            {/* Add Product Dropdown Button */}
            <div className="relative">
              <div className="inline-flex rounded-full shadow-xs">
                <button
                  onClick={() => setIsAddOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-l-full bg-primary px-4 py-2 text-xs font-semibold text-primary-foreground hover:bg-primary-hover transition-colors"
                >
                  <Plus className="h-4 w-4" />
                  Add product
                </button>
                <button
                  onClick={() => setShowAddMenu(!showAddMenu)}
                  aria-label="Toggle add product menu"
                  className="rounded-r-full border-l border-white/20 bg-primary px-2.5 py-2 text-primary-foreground hover:bg-primary-hover transition-colors"
                >
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
              </div>

              {showAddMenu && (
                <div
                  className="absolute right-0 mt-2 w-56 rounded-2xl border border-border bg-card p-1.5 shadow-xl z-20"
                  onClick={() => setShowAddMenu(false)}
                >
                  <button
                    onClick={() => setIsAddOpen(true)}
                    className="w-full text-left rounded-xl px-3 py-2 text-xs font-medium text-foreground hover:bg-surface-hover flex items-center gap-2 transition-colors"
                  >
                    <Sparkles className="h-4 w-4 text-primary" />
                    <span>Scrape ASIN or URL</span>
                  </button>
                  <button
                    onClick={() => {
                      setEditingProduct(null);
                      setIsManualOpen(true);
                    }}
                    className="w-full text-left rounded-xl px-3 py-2 text-xs font-medium text-foreground hover:bg-surface-hover flex items-center gap-2 transition-colors"
                  >
                    <Plus className="h-4 w-4 text-muted-foreground" />
                    <span>Add product manually</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Content State */}
        {loading ? (
          <div className="flex h-64 items-center justify-center">
            <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
          </div>
        ) : filteredProducts.length === 0 ? (
          /* Empty State */
          <div className="flex min-h-[460px] flex-col items-center justify-center rounded-3xl border border-dashed border-border bg-card p-12 text-center shadow-xs">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Package className="h-8 w-8" />
            </div>
            <h3 className="mt-4 text-lg font-bold text-foreground">No products found</h3>
            <p className="mt-1 max-w-sm text-xs text-muted-foreground leading-relaxed">
              Products will appear here as you create listings. Start by adding your first product from Amazon or manually.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                onClick={() => setIsAddOpen(true)}
                className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2.5 text-xs font-semibold text-primary-foreground shadow-xs hover:bg-primary-hover transition-colors"
              >
                <Plus className="h-4 w-4" />
                Add your first product
              </button>
              <Link
                href="/studio/create"
                className="inline-flex items-center gap-2 rounded-full border border-border bg-surface px-5 py-2.5 text-xs font-semibold text-foreground shadow-xs hover:bg-surface-hover transition-colors"
              >
                <Sparkles className="h-4 w-4 text-primary" />
                Create a listing
              </Link>
            </div>
          </div>
        ) : (
          /* Products Grid */
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((p) => {
              let images: string[] = [];
              try {
                if (p.sourceImagesJson) images = JSON.parse(p.sourceImagesJson);
              } catch {
                // ignore
              }
              const mainImg = images[0];

              return (
                <div
                  key={p.id}
                  className="group relative flex flex-col justify-between rounded-3xl border border-card-border bg-card p-5 shadow-xs transition-all hover:border-primary/40 hover:shadow-md"
                >
                  <div>
                    {/* Top image & badges (with neutral backdrop) */}
                    <div className="relative mb-4 flex h-48 w-full items-center justify-center overflow-hidden rounded-2xl image-review-backdrop border border-neutral-backdrop-border">
                      {mainImg ? (
                        <img
                          src={mainImg}
                          alt={p.title}
                          className="h-full w-full object-contain p-2 transition-transform duration-300 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-2 text-muted-foreground/60">
                          <ImageIcon className="h-10 w-10 stroke-[1.5]" />
                          <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                            No photo attached
                          </span>
                        </div>
                      )}

                      {/* Marketplace badge */}
                      <div className="absolute left-3 top-3 rounded-full bg-surface/95 px-2.5 py-1 text-[11px] font-bold text-foreground shadow-xs backdrop-blur-sm border border-border">
                        {p.marketplace || "IN"}
                      </div>

                      {/* Photo count */}
                      {images.length > 0 && (
                        <div className="absolute right-3 top-3 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">
                          {images.length} photos
                        </div>
                      )}
                    </div>

                    {/* Product Info */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-xs text-muted-foreground">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-[11px] text-primary font-semibold">
                            {p.asin || "MANUAL-SKU"}
                          </span>
                          {(p.id.includes("demo") || (p.title || "").includes("Demo")) && (
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20">
                              Demo data
                            </span>
                          )}
                        </div>
                        {p.price && (
                          <span className="font-semibold text-foreground">{p.price}</span>
                        )}
                      </div>

                      <Link
                        href={`/catalog/products/${p.id}`}
                        className="font-semibold text-foreground text-sm line-clamp-2 leading-snug hover:text-primary transition-colors"
                        title={p.title}
                      >
                        {p.title}
                      </Link>

                      {p.category && (
                        <p className="text-[11px] text-muted-foreground line-clamp-1">
                          {p.category}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Actions footer */}
                  <div className="mt-5 flex items-center justify-between border-t border-border pt-3">
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={(e) => handleCreateListingForProduct(p, e)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary hover:text-primary-foreground transition-colors"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        Listing
                      </button>

                      <Link
                        href={`/catalog/products/${p.id}`}
                        className="inline-flex items-center gap-1 rounded-full border border-border bg-surface px-2.5 py-1.5 text-xs font-semibold text-foreground hover:bg-surface-hover shadow-xs transition-colors"
                        title="View Reviews & Intel"
                      >
                        <MessageSquare className="h-3 w-3 text-success" />
                        <span>Reviews</span>
                      </Link>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => {
                          setEditingProduct({
                            id: p.id,
                            title: p.title,
                            asin: p.asin || undefined,
                            marketplace: p.marketplace || "IN",
                            price: p.price || undefined,
                            category: p.category || undefined,
                            bullets: p.bulletsJson ? JSON.parse(p.bulletsJson) : [""],
                            description: p.description || undefined,
                            reviewsText: p.reviewsText || undefined,
                            sourceImages: images,
                          });
                          setIsManualOpen(true);
                        }}
                        className="rounded-lg p-1.5 text-muted-foreground hover:bg-surface-hover hover:text-foreground transition-colors"
                        title="Edit product"
                      >
                        <Edit2 className="h-4 w-4" />
                      </button>
                      <button
                        onClick={(e) => handleDelete(p.id, e)}
                        className="rounded-lg p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors"
                        title="Delete product"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Add Product Modal (Scraper / ASIN / URL) */}
      <AddProductModal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        onSuccess={(newProduct) => {
          loadProducts();
        }}
      />

      {/* Manual Product Modal (Edit or Add) */}
      <ManualProductModal
        isOpen={isManualOpen}
        onClose={() => {
          setIsManualOpen(false);
          setEditingProduct(null);
        }}
        onSuccess={(saved) => {
          loadProducts();
        }}
        initialData={editingProduct}
      />
    </div>
  );
}
