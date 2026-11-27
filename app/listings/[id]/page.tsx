"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import {
  Sparkles,
  ChevronRight,
  Package,
  Layers,
  FileText,
  Image as ImageIcon,
  FileSpreadsheet,
  Download,
  CheckCircle2,
  Clock,
  ArrowRight,
  ExternalLink,
  SlidersHorizontal,
} from "lucide-react";
import { StrategyStepView } from "@/components/strategy/strategy-step-view";
import { CopyStepView } from "@/components/copy/copy-step-view";
import { ImagesStepView } from "@/components/images/images-step-view";
import { AplusStepView } from "@/components/aplus/aplus-step-view";
import { ExportStepView } from "@/components/export/export-step-view";

interface ListingDetail {
  id: string;
  productId: string;
  platform: string;
  marketplace: string;
  language: string;
  status: string;
  strategyJson?: string | null;
  copyJson?: string | null;
  product?: {
    id: string;
    title: string;
    asin?: string;
    brand?: string;
    category?: string;
    price?: string;
    bulletsJson?: string;
    description?: string;
    sourceImagesJson?: string;
    reviewsText?: string;
  } | null;
  brand?: {
    id: string;
    name: string;
    logoPath?: string;
    voiceNotes?: string;
  } | null;
}

const STEPS = [
  { id: "strategy", label: "Strategy", icon: Sparkles, number: 1 },
  { id: "copy", label: "Copy", icon: FileText, number: 2 },
  { id: "images", label: "Images", icon: ImageIcon, number: 3 },
  { id: "aplus", label: "A+", icon: FileSpreadsheet, number: 4 },
  { id: "export", label: "Export", icon: Download, number: 5 },
];

export default function ListingDetailPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const router = useRouter();
  const listingId = params.id as string;

  const [activeStep, setActiveStep] = useState("strategy");
  const [listing, setListing] = useState<ListingDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const step = searchParams.get("step");
    if (step && STEPS.some((s) => s.id === step)) {
      setActiveStep(step);
    }
  }, [searchParams]);

  useEffect(() => {
    const loadListing = async () => {
      try {
        setLoading(true);
        const res = await fetch(`/api/listings/${listingId}`);
        if (!res.ok) throw new Error("Listing not found");
        const data = await res.json();
        setListing(data);
      } catch (err: any) {
        setError(err.message || "Failed to load listing");
      } finally {
        setLoading(false);
      }
    };
    if (listingId) {
      loadListing();
    }
  }, [listingId]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
      </div>
    );
  }

  if (error || !listing) {
    return (
      <div className="min-h-screen bg-background p-8">
        <div className="mx-auto max-w-md rounded-2xl bg-card border border-border p-8 text-center shadow-xs">
          <p className="text-destructive font-medium text-sm">{error || "Listing not found"}</p>
          <Link
            href="/catalog/products"
            className="mt-4 inline-block text-xs font-semibold text-primary hover:underline"
          >
            ← Back to Products
          </Link>
        </div>
      </div>
    );
  }

  const product = listing.product;
  let images: string[] = [];
  try {
    if (product?.sourceImagesJson) images = JSON.parse(product.sourceImagesJson);
  } catch {
    // ignore
  }

  let bullets: string[] = [];
  try {
    if (product?.bulletsJson) bullets = JSON.parse(product.bulletsJson);
  } catch {
    // ignore
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Top Stepper Bar */}
      <div className="sticky top-0 z-30 border-b border-border bg-surface/90 backdrop-blur-md px-8 py-3">
        <div className="mx-auto max-w-6xl flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          {/* Breadcrumb & Title */}
          <div className="flex items-center gap-2 overflow-hidden">
            <Link
              href="/catalog/products"
              className="text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
            >
              Catalog
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-muted-foreground/60" />
            <span className="text-xs font-semibold text-foreground truncate max-w-[200px]">
              {product?.title || "Draft Listing"}
            </span>
            <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[10px] font-bold text-primary uppercase border border-primary/20">
              {listing.platform} • {listing.marketplace}
            </span>
            {(listing.id.includes("demo") || (product?.title || "").includes("Demo")) && (
              <span className="rounded-full bg-amber-500/10 px-2.5 py-0.5 text-[10px] font-bold text-amber-600 dark:text-amber-400 border border-amber-500/30">
                Demo data
              </span>
            )}
          </div>

          {/* Stepper Tabs - Segmented Control with numbered step indicators */}
          <nav aria-label="Listing generation steps" className="inline-flex items-center bg-surface-muted p-1 rounded-2xl border border-border gap-1">
            {STEPS.map((step) => {
              const Icon = step.icon;
              const isCurrent = activeStep === step.id;
              return (
                <button
                  key={step.id}
                  onClick={() => setActiveStep(step.id)}
                  className={`inline-flex items-center gap-2 rounded-xl px-3 py-1.5 text-xs font-semibold transition-all ${
                    isCurrent
                      ? "bg-card text-foreground shadow-xs border border-border/80 font-bold"
                      : "text-muted-foreground hover:bg-surface-hover hover:text-foreground border border-transparent"
                  }`}
                >
                  <span
                    className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold transition-colors ${
                      isCurrent
                        ? "bg-primary text-primary-foreground"
                        : "bg-border text-muted-foreground"
                    }`}
                  >
                    {step.number}
                  </span>
                  <span>{step.label}</span>
                </button>
              );
            })}

            <div className="h-4 w-px bg-border hidden sm:block mx-1" />
            <Link
              href={`/studio/scale?masterListingId=${listing.id}`}
              className="inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors"
              title="Scale this listing into variations, translations, or new products"
            >
              <SlidersHorizontal className="h-3.5 w-3.5 text-primary" />
              <span>Scale</span>
            </Link>
          </nav>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="mx-auto max-w-6xl p-8">
        {/* Step 1: Strategy Screen */}
        {activeStep === "strategy" && (
          <StrategyStepView
            listingId={listing.id}
            product={product}
            brand={listing.brand}
            initialStrategy={(() => {
              try {
                return listing.strategyJson ? JSON.parse(listing.strategyJson) : null;
              } catch {
                return null;
              }
            })()}
            onStrategyUpdated={(updated) => {
              setListing((prev) =>
                prev ? { ...prev, strategyJson: JSON.stringify(updated) } : null
              );
            }}
          />
        )}

        {/* Step 2: Copy Screen */}
        {activeStep === "copy" && (
          <CopyStepView
            listingId={listing.id}
            product={product}
            brand={listing.brand}
            initialCopy={(() => {
              try {
                return listing.copyJson ? JSON.parse(listing.copyJson) : null;
              } catch {
                return null;
              }
            })()}
            onCopyUpdated={(updated) => {
              setListing((prev) =>
                prev ? { ...prev, copyJson: JSON.stringify(updated) } : null
              );
            }}
          />
        )}

        {/* Step 3: Images Screen */}
        {activeStep === "images" && (
          <ImagesStepView
            listingId={listing.id}
            product={product}
            brand={listing.brand}
            onAssetsUpdated={() => {
              // reload if needed
            }}
          />
        )}

        {/* Step 4: A+ Content Screen */}
        {activeStep === "aplus" && (
          <AplusStepView
            listingId={listing.id}
            product={product}
            brand={listing.brand}
          />
        )}

        {/* Step 5: Export Screen */}
        {activeStep === "export" && (
          <ExportStepView
            listingId={listing.id}
            product={product}
            brand={listing.brand}
          />
        )}

        {/* Other Steps Placeholders */}
        {activeStep !== "strategy" && activeStep !== "copy" && activeStep !== "images" && activeStep !== "aplus" && activeStep !== "export" && (
          <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center shadow-xs">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground">
              <Layers className="h-6 w-6" />
            </div>
            <h3 className="mt-4 text-base font-bold text-foreground capitalize">
              Step {STEPS.find((s) => s.id === activeStep)?.number}: {activeStep}
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              This pipeline stage unlocks once creative steps are complete.
            </p>
            <button
              onClick={() => setActiveStep("strategy")}
              className="mt-5 inline-flex items-center gap-2 rounded-full border border-border px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted transition-colors"
            >
              ← Back to Strategy
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
