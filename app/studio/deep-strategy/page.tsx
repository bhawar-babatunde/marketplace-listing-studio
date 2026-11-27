"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Lightbulb,
  Sparkles,
  Package,
  MessageSquare,
  AlertTriangle,
  ArrowRight,
  Loader2,
  CheckCircle2,
  ShieldAlert,
  ChevronRight,
  TrendingUp,
  Target,
  RefreshCw,
} from "lucide-react";
import { useAppShell } from "@/components/layout/app-shell-context";
import { useJob } from "@/hooks/use-job";
import { FullStrategyResult } from "@/server/services/strategy";

export default function DeepStrategyPage() {
  const router = useRouter();
  const { activeBrandId } = useAppShell();

  const [products, setProducts] = useState<any[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string>("");
  const [loadingProducts, setLoadingProducts] = useState(true);

  const [strategyData, setStrategyData] = useState<FullStrategyResult | null>(null);
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [existingListingId, setExistingListingId] = useState<string | null>(null);

  // Poll running job
  const { job } = useJob(activeJobId, 1000);

  // Load products
  useEffect(() => {
    const loadProducts = async () => {
      try {
        setLoadingProducts(true);
        const url = activeBrandId
          ? `/api/products?brandId=${activeBrandId}`
          : "/api/products";
        const res = await fetch(url);
        if (res.ok) {
          const data = await res.json();
          setProducts(data);
          if (data.length > 0 && !selectedProductId) {
            setSelectedProductId(data[0].id);
          }
        }
      } catch {
        // ignore
      } finally {
        setLoadingProducts(false);
      }
    };
    loadProducts();
  }, [activeBrandId]);

  // Load strategy for selected product
  const loadProductStrategy = async (pId: string) => {
    if (!pId) return;
    try {
      const res = await fetch(`/api/strategy?productId=${pId}`);
      if (res.ok) {
        const data = await res.json();
        setStrategyData(data.strategy);
        setExistingListingId(data.listingId);
      }
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    if (selectedProductId) {
      loadProductStrategy(selectedProductId);
    }
  }, [selectedProductId]);

  // Handle job completion
  useEffect(() => {
    if (job?.status === "completed") {
      loadProductStrategy(selectedProductId).finally(() => {
        setActiveJobId(null);
      });
    } else if (job?.status === "failed") {
      setActiveJobId(null);
      alert("Deep strategy analysis failed: " + (job.error || "Unknown error"));
    }
  }, [job?.status, selectedProductId]);

  const handleRunAnalysis = async () => {
    if (!selectedProductId) return;
    try {
      const res = await fetch("/api/strategy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: selectedProductId,
          listingId: existingListingId,
        }),
      });
      const data = await res.json();
      if (res.ok && data.jobId) {
        setActiveJobId(data.jobId);
      } else {
        alert(data.error || "Failed to trigger strategy analysis");
      }
    } catch (err: any) {
      alert("Error: " + err.message);
    }
  };

  const handleConvertToListing = async () => {
    if (!selectedProductId) return;
    try {
      if (existingListingId) {
        router.push(`/listings/${existingListingId}`);
        return;
      }
      const res = await fetch("/api/listings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: selectedProductId,
          platform: "amazon",
          marketplace: "IN",
        }),
      });
      if (res.ok) {
        const listing = await res.json();
        if (strategyData) {
          await fetch(`/api/listings/${listing.id}/strategy`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ strategy: strategyData }),
          });
        }
        router.push(`/listings/${listing.id}`);
      }
    } catch {
      // ignore
    }
  };

  const selectedProduct = products.find((p) => p.id === selectedProductId);
  const unverifiedClaims =
    strategyData?.strategy?.differentiators?.filter((d) => !d.verified) || [];

  return (
    <div className="min-h-screen bg-background p-8">
      <div className="mx-auto max-w-5xl py-4 space-y-8">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Link href="/studio/create" className="hover:text-foreground transition-colors">
            Create Hub
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="font-semibold text-foreground">Deep Strategy</span>
        </div>

        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary-light text-primary border border-primary/20 shadow-xs">
              <Lightbulb className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Deep Creative Strategy
              </h1>
              <p className="mt-1 text-xs text-muted-foreground max-w-xl">
                Uncover customer psychology, real buying objections, competitor gaps, and unverified claim risks before generating creative assets.
              </p>
            </div>
          </div>

          {/* Product Selector Dropdown & Run Button */}
          <div className="flex flex-wrap items-center gap-3">
            {products.length > 0 && (
              <select
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
                disabled={!!activeJobId}
                aria-label="Select product for deep strategy"
                className="rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground shadow-sm hover:bg-surface focus:outline-none"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title.slice(0, 32)}... ({p.asin || p.marketplace})
                  </option>
                ))}
              </select>
            )}

            <button
              onClick={handleRunAnalysis}
              disabled={!selectedProductId || !!activeJobId}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-primary/90 disabled:opacity-50 transition-colors"
            >
              {activeJobId ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Mining Insights... {job?.progress || 0}%
                </>
              ) : strategyData ? (
                <>
                  <RefreshCw className="h-3.5 w-3.5" />
                  Rerun Deep Strategy
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  Run Deep Strategy
                </>
              )}
            </button>
          </div>
        </div>

        {/* Progress Bar (if running) */}
        {activeJobId && (
          <div className="rounded-2xl border border-primary/20 bg-primary/10/50 p-5 shadow-sm">
            <div className="flex items-center justify-between text-xs font-semibold text-foreground mb-2">
              <span className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                {job?.progress && job.progress < 35
                  ? "Analyzing product packaging & physical features..."
                  : job?.progress && job.progress < 70
                  ? "Extracting customer desires, objections & echo language..."
                  : "Identifying competitor gaps & positioning strategy..."}
              </span>
              <span className="font-mono text-primary">{job?.progress || 0}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-orange-100">
              <div
                className="h-full bg-primary transition-all duration-500 ease-out"
                style={{ width: `${job?.progress || 10}%` }}
              />
            </div>
          </div>
        )}

        {/* Empty Catalog Notice */}
        {products.length === 0 && !loadingProducts && (
          <div className="flex min-h-[360px] flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card p-12 text-center shadow-sm">
            <Package className="h-10 w-10 text-muted-foreground" />
            <h3 className="mt-3 text-base font-bold text-foreground">
              No products found in catalog
            </h3>
            <p className="mt-1 text-xs text-muted-foreground max-w-sm">
              Add your first product to run deep customer insights and competitor gap analysis.
            </p>
            <Link
              href="/catalog/products"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-primary/90"
            >
              Go to Products Catalog
            </Link>
          </div>
        )}

        {/* Deep Strategy Results Content */}
        {strategyData && selectedProduct && (
          <div className="space-y-6">
            {/* Top Convert Banner */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl border border-primary/20 bg-primary-light/40 p-5 shadow-xs">
              <div>
                <span className="text-[11px] font-bold text-primary uppercase tracking-wider">
                  Actionable Strategy Blueprint Ready
                </span>
                <p className="text-xs text-foreground font-medium mt-0.5">
                  Convert these customer insights into high-converting Amazon visual assets.
                </p>
              </div>
              <button
                onClick={handleConvertToListing}
                className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-primary/90 transition-colors shrink-0"
              >
                <span>Convert to 7-Image Listing</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Unverified Claims Alert */}
            {unverifiedClaims.length > 0 && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 shadow-sm">
                <div className="flex items-start gap-3">
                  <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
                  <div className="space-y-1 text-xs text-amber-900">
                    <p className="font-bold uppercase tracking-wider text-amber-900">
                      Unverified Claims & Compliance Flag ({unverifiedClaims.length})
                    </p>
                    <p className="text-amber-800">
                      The following claims lack verifiable proof in the provided reviews or product packaging:
                    </p>
                    <ul className="list-disc list-inside space-y-1 pt-1">
                      {unverifiedClaims.map((claim, idx) => (
                        <li key={idx}>
                          <span className="font-semibold">"{claim.claim}"</span>
                          {claim.evidence && (
                            <span className="text-amber-700 text-[11px] ml-1">
                              ({claim.evidence})
                            </span>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              </div>
            )}

            {/* Executive Psychology Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">
                  <Target className="h-4 w-4 text-primary" />
                  Target Customer & Motivation
                </div>
                <p className="text-xs text-foreground font-medium leading-relaxed">
                  {strategyData.strategy.customer}
                </p>
              </div>

              <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">
                  <TrendingUp className="h-4 w-4 text-blue-500" />
                  Pain Point & Inertia
                </div>
                <p className="text-xs text-foreground font-medium leading-relaxed">
                  {strategyData.strategy.pain}
                  <span className="mt-2 text-[11px] text-muted-foreground block">
                    <strong className="text-foreground">Cost of Doing Nothing:</strong> {strategyData.strategy.inertia}
                  </span>
                </p>
              </div>

              <div className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                <div className="flex items-center gap-2 text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">
                  <ShieldAlert className="h-4 w-4 text-purple-500" />
                  Who It Is NOT For (Return Filter)
                </div>
                <p className="text-xs text-foreground font-medium leading-relaxed">
                  {strategyData.strategy.not_for}
                </p>
              </div>
            </div>

            {/* Customer Voice & Competitor Gaps Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Customer Voice Themes */}
              <div className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                    <MessageSquare className="h-4 w-4 text-emerald-500" />
                    Customer Insights & Purchase Drivers
                  </h3>

                  {strategyData.voc.confidence === "low" ? (
                    <span className="rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold px-2 py-0.5 border border-amber-200">
                      Low Confidence (&lt; 10 reviews)
                    </span>
                  ) : (
                    <span className="rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold px-2 py-0.5 border border-emerald-200">
                      Grounding: High
                    </span>
                  )}
                </div>

                {strategyData.voc.note && strategyData.voc.confidence === "low" && (
                  <div className="flex items-start gap-2 rounded-xl bg-amber-50 p-3 text-xs text-amber-900 border border-amber-200">
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                    <p className="leading-relaxed">{strategyData.voc.note}</p>
                  </div>
                )}

                {/* Desires */}
                <div>
                  <span className="text-[11px] font-semibold text-muted-foreground block mb-2">
                    Core Emotional Desires:
                  </span>
                  <div className="space-y-2">
                    {strategyData.voc.top_desires.map((des, idx) => (
                      <div key={idx} className="rounded-xl bg-surface p-3 border border-border">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-foreground">{des.theme}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                              des.frequency === "high"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-muted text-foreground"
                            }`}
                          >
                            {des.frequency}
                          </span>
                        </div>
                        {des.evidence_phrases && des.evidence_phrases.length > 0 && (
                          <p className="mt-1 text-[11px] text-muted-foreground italic">
                            "{des.evidence_phrases[0]}"
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Pre-purchase objections */}
                <div>
                  <span className="text-[11px] font-semibold text-muted-foreground block mb-1">
                    Pre-Purchase Objections to Disarm:
                  </span>
                  <ul className="space-y-1.5 text-xs text-foreground list-disc list-inside">
                    {strategyData.voc.objections_before_buying.map((obj, i) => (
                      <li key={i}>{obj}</li>
                    ))}
                  </ul>
                </div>

                {/* Verbatim language */}
                {strategyData.voc.language_customers_use.length > 0 && (
                  <div>
                    <span className="text-[11px] font-semibold text-muted-foreground block mb-1">
                      Customer Verbatim Phrases to Echo:
                    </span>
                    <div className="flex flex-wrap gap-1.5 mt-1">
                      {strategyData.voc.language_customers_use.map((phrase, i) => (
                        <span key={i} className="rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-0.5 text-[11px]">
                          "{phrase}"
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Competitor Gaps & Differentiators */}
              <div className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4">
                <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-blue-500" />
                  Competitor Gaps & Differentiators
                </h3>

                {/* Competitor Gaps from Reviews */}
                {strategyData.voc.competitor_gaps && strategyData.voc.competitor_gaps.length > 0 && (
                  <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 space-y-2">
                    <span className="text-xs font-bold text-blue-900 uppercase tracking-wider flex items-center gap-1.5">
                      <Target className="h-3.5 w-3.5 text-blue-600" />
                      Competitor Gaps (Flaws We Win On)
                    </span>
                    <ul className="space-y-1.5 text-xs text-blue-950 list-disc list-inside">
                      {strategyData.voc.competitor_gaps.map((gap, i) => (
                        <li key={i} className="leading-snug">{gap}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Differentiators */}
                <div>
                  <span className="text-[11px] font-semibold text-muted-foreground block mb-2">
                    Key Differentiators vs Alternatives:
                  </span>
                  <div className="space-y-2">
                    {strategyData.strategy.differentiators.map((diff, idx) => (
                      <div
                        key={idx}
                        className={`rounded-xl p-3 border ${
                          diff.verified
                            ? "bg-blue-50/40 border-blue-100"
                            : "bg-amber-50/40 border-amber-200"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-foreground">{diff.claim}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                              diff.verified
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {diff.verified ? "Verified" : "Unverified"}
                          </span>
                        </div>
                        {diff.evidence && (
                          <p className="mt-1 text-[11px] text-muted-foreground">
                            Evidence: {diff.evidence}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Category Must-Haves */}
                {strategyData.strategy.category_musts.length > 0 && (
                  <div>
                    <span className="text-[11px] font-semibold text-muted-foreground block mb-1">
                      Category Proof Must-Haves:
                    </span>
                    <ul className="space-y-1 text-xs text-foreground list-disc list-inside">
                      {strategyData.strategy.category_musts.map((must, i) => (
                        <li key={i}>{must}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
