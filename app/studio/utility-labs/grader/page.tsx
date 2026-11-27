"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Award,
  ArrowLeft,
  Plus,
  Trash2,
  RefreshCw,
  Sparkles,
  Loader2,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  TrendingDown,
  TrendingUp,
  ShieldCheck,
  ShieldAlert,
  ArrowRight,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Clock,
  Layers,
  Database,
  Edit3,
  X,
  Check,
} from "lucide-react";
import { GradedListingResult, CompareAuditResult, WhereYouLoseItem, MissingClaimItem } from "@/server/services/grader";
import { cn } from "@/lib/utils";

interface SlotState {
  id: string;
  role: "mine" | "competitor";
  label: string;
  identifier: string; // ASIN or URL
  marketplace: string;
  status: "idle" | "scraping" | "scraped" | "failed";
  data: any | null;
  error?: string | null;
  lastScraped?: string;
  fromCache?: boolean;
  manualFormOpen?: boolean;
}

const MARKETPLACES = [
  { code: "US", name: "United States (US)" },
  { code: "IN", name: "India (IN)" },
  { code: "UK", name: "United Kingdom (UK)" },
  { code: "DE", name: "Germany (DE)" },
  { code: "CA", name: "Canada (CA)" },
  { code: "FR", name: "France (FR)" },
  { code: "ES", name: "Spain (ES)" },
  { code: "IT", name: "Italy (IT)" },
  { code: "JP", name: "Japan (JP)" },
  { code: "AU", name: "Australia (AU)" },
];

export default function GraderComparePage() {
  const router = useRouter();

  // Slots: Mine is fixed slot 0, Competitors are up to 3 slots
  const [mineSlot, setMineSlot] = useState<SlotState>({
    id: "mine",
    role: "mine",
    label: "My Listing (Mine)",
    identifier: "",
    marketplace: "US",
    status: "idle",
    data: null,
  });

  const [competitors, setCompetitors] = useState<SlotState[]>([
    {
      id: "comp_1",
      role: "competitor",
      label: "Competitor 1",
      identifier: "",
      marketplace: "US",
      status: "idle",
      data: null,
    },
  ]);

  const [isScrapingAll, setIsScrapingAll] = useState(false);
  const [isGrading, setIsGrading] = useState(false);
  const [isFixingWithBuilder, setIsFixingWithBuilder] = useState(false);
  const [compareResult, setCompareResult] = useState<CompareAuditResult | null>(null);

  // Manual modal / edit state for a slot
  const [manualSlotId, setManualSlotId] = useState<string | null>(null);
  const [manualForm, setManualForm] = useState<{
    title: string;
    brand: string;
    category: string;
    price: string;
    bullets: string;
    description: string;
    reviewCount: number;
    rating: number;
  }>({
    title: "",
    brand: "",
    category: "",
    price: "",
    bullets: "",
    description: "",
    reviewCount: 0,
    rating: 4.5,
  });

  useEffect(() => {
    document.title = "Listing Grader • Compare Mode | Listing Studio";
  }, []);

  const addCompetitor = () => {
    if (competitors.length >= 3) return;
    const nextIdx = competitors.length + 1;
    setCompetitors((prev) => [
      ...prev,
      {
        id: `comp_${Date.now()}`,
        role: "competitor",
        label: `Competitor ${nextIdx}`,
        identifier: "",
        marketplace: "US",
        status: "idle",
        data: null,
      },
    ]);
  };

  const removeCompetitor = (id: string) => {
    setCompetitors((prev) => prev.filter((c) => c.id !== id));
  };

  const updateCompetitor = (id: string, updates: Partial<SlotState>) => {
    setCompetitors((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...updates } : c))
    );
  };

  // Scrape single ASIN with 24-hr cache support
  const scrapeSlot = async (slot: SlotState, forceRescrape = false): Promise<any> => {
    if (!slot.identifier.trim()) return null;

    try {
      if (slot.role === "mine") {
        setMineSlot((prev) => ({ ...prev, status: "scraping", error: null }));
      } else {
        updateCompetitor(slot.id, { status: "scraping", error: null });
      }

      const res = await fetch("/api/grader/scrape", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          identifier: slot.identifier.trim(),
          marketplace: slot.marketplace,
          forceRescrape,
        }),
      });

      const json = await res.json();

      if (!json.success || json.blocked) {
        const errorMsg = json.message || "Amazon blocked this request. Paste the details manually instead";
        if (slot.role === "mine") {
          setMineSlot((prev) => ({
            ...prev,
            status: "failed",
            error: errorMsg,
            data: json.partialData || { identifier: slot.identifier, marketplace: slot.marketplace },
          }));
        } else {
          updateCompetitor(slot.id, {
            status: "failed",
            error: errorMsg,
            data: json.partialData || { identifier: slot.identifier, marketplace: slot.marketplace },
          });
        }
        return null;
      }

      // Success
      if (slot.role === "mine") {
        setMineSlot((prev) => ({
          ...prev,
          status: "scraped",
          error: null,
          data: json.data,
          lastScraped: json.lastScraped,
          fromCache: json.fromCache,
        }));
      } else {
        updateCompetitor(slot.id, {
          status: "scraped",
          error: null,
          data: json.data,
          lastScraped: json.lastScraped,
          fromCache: json.fromCache,
        });
      }

      return json.data;
    } catch (err: any) {
      const errorMsg = err.message || "Failed to reach scraping service";
      if (slot.role === "mine") {
        setMineSlot((prev) => ({ ...prev, status: "failed", error: errorMsg }));
      } else {
        updateCompetitor(slot.id, { status: "failed", error: errorMsg });
      }
      return null;
    }
  };

  // Scrape All sequentially one at a time with gentle pacing
  const handleScrapeAll = async () => {
    setIsScrapingAll(true);
    setCompareResult(null);

    // 1. Scrape Mine
    if (mineSlot.identifier.trim()) {
      await scrapeSlot(mineSlot);
    }

    // 2. Scrape Competitors in series
    for (const comp of competitors) {
      if (comp.identifier.trim()) {
        await scrapeSlot(comp);
      }
    }

    setIsScrapingAll(false);
  };

  // Open manual fallback form for an ASIN that failed
  const openManualForm = (slot: SlotState) => {
    setManualSlotId(slot.id);
    const existing = slot.data || {};
    setManualForm({
      title: existing.title || "",
      brand: existing.brand || "",
      category: existing.category || "",
      price: existing.price || "",
      bullets: Array.isArray(existing.bullets) ? existing.bullets.join("\n") : (existing.bullets || ""),
      description: existing.description || "",
      reviewCount: existing.reviewCount || 0,
      rating: existing.rating || 4.5,
    });
  };

  const handleSaveManualForm = () => {
    if (!manualSlotId) return;

    const bulletsList = manualForm.bullets
      .split("\n")
      .map((b) => b.trim())
      .filter(Boolean);

    const updatedData = {
      title: manualForm.title,
      brand: manualForm.brand,
      category: manualForm.category,
      price: manualForm.price,
      bullets: bulletsList,
      description: manualForm.description,
      reviewCount: Number(manualForm.reviewCount) || 0,
      rating: Number(manualForm.rating) || 4.5,
      imageUrls: [],
    };

    if (manualSlotId === "mine") {
      setMineSlot((prev) => ({
        ...prev,
        status: "scraped",
        error: null,
        data: updatedData,
      }));
    } else {
      updateCompetitor(manualSlotId, {
        status: "scraped",
        error: null,
        data: updatedData,
      });
    }

    setManualSlotId(null);
  };

  // Run Prompt 6.9 Grading on Mine and Competitors
  const handleRunCompareGrading = async () => {
    if (!mineSlot.data || !mineSlot.data.title) {
      alert("Please scrape or manually input data for 'My Listing' before grading.");
      return;
    }

    try {
      setIsGrading(true);

      const activeCompetitorData = competitors
        .filter((c) => c.data && c.data.title)
        .map((c) => ({
          identifier: c.identifier || c.data.asin || "Competitor",
          asin: c.data.asin || (c.identifier.length === 10 ? c.identifier : undefined),
          title: c.data.title,
          brand: c.data.brand,
          category: c.data.category,
          price: c.data.price,
          marketplace: c.marketplace,
          bullets: c.data.bullets || [],
          description: c.data.description,
          imageUrls: c.data.imageUrls || [],
          rating: c.data.rating,
          reviewCount: c.data.reviewCount,
          reviewsSummary: c.data.reviewsText || c.data.customersSay,
          lastScraped: c.lastScraped,
          fromCache: c.fromCache,
        }));

      const res = await fetch("/api/grader/compare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mine: {
            identifier: mineSlot.identifier || mineSlot.data.asin || "My Product",
            asin: mineSlot.data.asin || (mineSlot.identifier.length === 10 ? mineSlot.identifier : undefined),
            title: mineSlot.data.title,
            brand: mineSlot.data.brand,
            category: mineSlot.data.category,
            price: mineSlot.data.price,
            marketplace: mineSlot.marketplace,
            bullets: mineSlot.data.bullets || [],
            description: mineSlot.data.description,
            imageUrls: mineSlot.data.imageUrls || [],
            rating: mineSlot.data.rating,
            reviewCount: mineSlot.data.reviewCount,
            reviewsSummary: mineSlot.data.reviewsText || mineSlot.data.customersSay,
            lastScraped: mineSlot.lastScraped,
            fromCache: mineSlot.fromCache,
          },
          competitors: activeCompetitorData,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Grading failed");
      }

      const json = await res.json();
      setCompareResult(json.result);
    } catch (err: any) {
      alert(err.message || "Failed to compare and grade listings");
    } finally {
      setIsGrading(false);
    }
  };

  // Fix with Listing Builder: creates draft listing pre-filled with findings
  const handleFixWithListingBuilder = async () => {
    if (!compareResult || !mineSlot.data) return;

    try {
      setIsFixingWithBuilder(true);
      const res = await fetch("/api/grader/fix", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mine: {
            ...mineSlot.data,
            marketplace: mineSlot.marketplace,
          },
          findings: {
            bottleneck: compareResult.mine.bottleneck,
            top_3_fixes: compareResult.mine.top_3_fixes,
            whereYouLose: compareResult.whereYouLose,
            claimsYouDontMake: compareResult.claimsYouDontMake,
          },
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Failed to initialize listing");
      }

      const json = await res.json();
      router.push(`/listings/${json.listingId}?step=strategy`);
    } catch (err: any) {
      alert(err.message || "Failed to create draft listing");
    } finally {
      setIsFixingWithBuilder(false);
    }
  };

  const formatScrapeTime = (isoString?: string) => {
    if (!isoString) return "";
    const date = new Date(isoString);
    return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto p-6">
      {/* Top Breadcrumb */}
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Link
          href="/studio/utility-labs"
          className="hover:text-foreground transition-colors flex items-center gap-1 font-medium"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Utility Labs</span>
        </Link>
        <span>/</span>
        <span className="text-foreground font-semibold">Listing Grader • Compare Mode</span>
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight flex items-center gap-2.5">
            <Award className="w-6 h-6 text-primary" />
            <span>Listing Grader: ASIN Compare</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Audit your ASIN side-by-side against up to 3 competitors using strict Amazon conversion rubrics (Prompt 6.9).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleScrapeAll}
            disabled={isScrapingAll || !mineSlot.identifier.trim()}
            className="px-4 py-2 rounded-xl bg-surface hover:bg-muted text-foreground text-xs font-semibold border border-border transition-colors flex items-center gap-1.5 shadow-xs disabled:opacity-50"
          >
            {isScrapingAll ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
            ) : (
              <RefreshCw className="w-3.5 h-3.5 text-primary" />
            )}
            <span>Scrape All ASINs</span>
          </button>

          <button
            onClick={handleRunCompareGrading}
            disabled={isGrading || !mineSlot.data}
            className="px-5 py-2 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold shadow-xs transition-colors flex items-center gap-2 disabled:opacity-50"
          >
            {isGrading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Auditing with Gemini...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Run Compare Audit</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Intake Section: Mine + Up to 3 Competitors */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Slot 0: Mine */}
        <div className="bg-card rounded-3xl border-2 border-primary/30 p-5 shadow-xs flex flex-col justify-between space-y-4 relative">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-primary text-primary-foreground uppercase tracking-wider">
                Mine (Target)
              </span>
              {mineSlot.lastScraped && (
                <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  <span>{mineSlot.fromCache ? "Cached" : "Scraped"} {formatScrapeTime(mineSlot.lastScraped)}</span>
                </span>
              )}
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">My ASIN or URL</label>
              <input
                type="text"
                value={mineSlot.identifier}
                onChange={(e) => setMineSlot((prev) => ({ ...prev, identifier: e.target.value }))}
                placeholder="e.g. B01HQCKG4O or Amazon URL"
                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-mono"
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-foreground">Marketplace</label>
              <select
                value={mineSlot.marketplace}
                onChange={(e) => setMineSlot((prev) => ({ ...prev, marketplace: e.target.value }))}
                className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
              >
                {MARKETPLACES.map((mp) => (
                  <option key={mp.code} value={mp.code}>
                    {mp.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Error / Blocked Alert */}
            {mineSlot.status === "failed" && (
              <div className="p-3 rounded-2xl bg-destructive/10 border border-destructive/20 text-xs space-y-2">
                <div className="flex items-start gap-1.5 text-destructive font-semibold">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{mineSlot.error || "Scrape failed or blocked"}</span>
                </div>
                <button
                  type="button"
                  onClick={() => openManualForm(mineSlot)}
                  className="w-full py-1.5 rounded-lg bg-surface hover:bg-muted text-foreground font-semibold text-[11px] border border-border transition-colors flex items-center justify-center gap-1"
                >
                  <Edit3 className="w-3.5 h-3.5 text-primary" />
                  <span>Paste Details Manually</span>
                </button>
              </div>
            )}

            {/* Scraped Info Preview */}
            {mineSlot.data && (
              <div className="p-3 rounded-2xl bg-surface border border-border space-y-1.5 text-xs">
                <span className="font-bold text-foreground line-clamp-1">
                  {mineSlot.data.title || "Untitled Product"}
                </span>
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>Reviews: {mineSlot.data.reviewCount ?? 0}</span>
                  <span>Rating: {mineSlot.data.rating ?? "N/A"} ★</span>
                </div>
                {Number(mineSlot.data.reviewCount || 0) < 10 && (
                  <span className="inline-flex items-center gap-1 text-[10px] text-amber-500 font-bold bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20">
                    <AlertTriangle className="w-3 h-3" />
                    <span>Low confidence (&lt; 10 reviews)</span>
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 pt-2 border-t border-border/60">
            <button
              onClick={() => scrapeSlot(mineSlot, false)}
              disabled={mineSlot.status === "scraping" || !mineSlot.identifier.trim()}
              className="flex-1 py-1.5 rounded-xl bg-surface hover:bg-muted text-foreground text-xs font-semibold border border-border transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {mineSlot.status === "scraping" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5" />
              )}
              <span>{mineSlot.data ? "Re-scrape" : "Scrape"}</span>
            </button>
            <button
              onClick={() => openManualForm(mineSlot)}
              className="px-2.5 py-1.5 rounded-xl bg-surface hover:bg-muted text-muted-foreground hover:text-foreground text-xs font-semibold border border-border"
              title="Edit or paste details manually"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Competitor Slots 1 through 3 */}
        {competitors.map((comp, idx) => (
          <div
            key={comp.id}
            className="bg-card rounded-3xl border border-border p-5 shadow-xs flex flex-col justify-between space-y-4 relative hover:border-primary/40 transition-all"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-muted text-muted-foreground uppercase tracking-wider">
                  Competitor {idx + 1}
                </span>
                <div className="flex items-center gap-1">
                  {comp.lastScraped && (
                    <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      <span>{comp.fromCache ? "Cached" : "Scraped"} {formatScrapeTime(comp.lastScraped)}</span>
                    </span>
                  )}
                  {competitors.length > 1 && (
                    <button
                      onClick={() => removeCompetitor(comp.id)}
                      className="p-1 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors ml-1"
                      title="Remove Competitor"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Competitor ASIN / URL</label>
                <input
                  type="text"
                  value={comp.identifier}
                  onChange={(e) => updateCompetitor(comp.id, { identifier: e.target.value })}
                  placeholder="e.g. B08N5WRWNW or URL"
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Marketplace</label>
                <select
                  value={comp.marketplace}
                  onChange={(e) => updateCompetitor(comp.id, { marketplace: e.target.value })}
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  {MARKETPLACES.map((mp) => (
                    <option key={mp.code} value={mp.code}>
                      {mp.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Error / Blocked Alert */}
              {comp.status === "failed" && (
                <div className="p-3 rounded-2xl bg-destructive/10 border border-destructive/20 text-xs space-y-2">
                  <div className="flex items-start gap-1.5 text-destructive font-semibold">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{comp.error || "Scrape failed or blocked"}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openManualForm(comp)}
                    className="w-full py-1.5 rounded-lg bg-surface hover:bg-muted text-foreground font-semibold text-[11px] border border-border transition-colors flex items-center justify-center gap-1"
                  >
                    <Edit3 className="w-3.5 h-3.5 text-primary" />
                    <span>Paste Details Manually</span>
                  </button>
                </div>
              )}

              {/* Scraped Info Preview */}
              {comp.data && (
                <div className="p-3 rounded-2xl bg-surface border border-border space-y-1.5 text-xs">
                  <span className="font-bold text-foreground line-clamp-1">
                    {comp.data.title || "Untitled Product"}
                  </span>
                  <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                    <span>Reviews: {comp.data.reviewCount ?? 0}</span>
                    <span>Rating: {comp.data.rating ?? "N/A"} ★</span>
                  </div>
                  {Number(comp.data.reviewCount || 0) < 10 && (
                    <span className="inline-flex items-center gap-1 text-[10px] text-amber-500 font-bold bg-amber-500/10 px-2 py-0.5 rounded-md border border-amber-500/20">
                      <AlertTriangle className="w-3 h-3" />
                      <span>Low confidence (&lt; 10 reviews)</span>
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-border/60">
              <button
                onClick={() => scrapeSlot(comp, false)}
                disabled={comp.status === "scraping" || !comp.identifier.trim()}
                className="flex-1 py-1.5 rounded-xl bg-surface hover:bg-muted text-foreground text-xs font-semibold border border-border transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {comp.status === "scraping" ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                <span>{comp.data ? "Re-scrape" : "Scrape"}</span>
              </button>
              <button
                onClick={() => openManualForm(comp)}
                className="px-2.5 py-1.5 rounded-xl bg-surface hover:bg-muted text-muted-foreground hover:text-foreground text-xs font-semibold border border-border"
                title="Edit or paste details manually"
              >
                <Edit3 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}

        {/* Add Competitor Button Card */}
        {competitors.length < 3 && (
          <button
            onClick={addCompetitor}
            className="rounded-3xl border-2 border-dashed border-border p-6 flex flex-col items-center justify-center text-center gap-2 text-muted-foreground hover:text-foreground hover:border-primary/50 hover:bg-surface/50 transition-all min-h-[220px]"
          >
            <div className="w-10 h-10 rounded-2xl bg-surface border border-border flex items-center justify-center">
              <Plus className="w-5 h-5 text-primary" />
            </div>
            <span className="text-xs font-bold">Add Competitor ASIN</span>
            <span className="text-[11px] text-muted-foreground">Compare up to 3 competitors</span>
          </button>
        )}
      </div>

      {/* Compare Audit Results Display */}
      {compareResult && (
        <div className="space-y-6 pt-4 border-t border-border">
          {/* Top Banner / Summary */}
          <div className="bg-card rounded-3xl border border-border p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-primary text-primary-foreground">
                  Score: {compareResult.mine.total}/100
                </span>
                <span className="px-3 py-1 rounded-full text-xs font-bold uppercase bg-surface text-foreground border border-border">
                  Bottleneck: {compareResult.mine.bottleneck}
                </span>
                <span className="text-xs text-muted-foreground">
                  Compared against {compareResult.competitors.length} competitors (Highest: {compareResult.summary.highestCompetitorTotal}/100)
                </span>
              </div>
              <h2 className="text-xl font-bold text-foreground">
                Listing Grader Comparison Analysis
              </h2>
              <p className="text-xs text-muted-foreground max-w-2xl leading-relaxed italic">
                "{compareResult.mine.creative_director_note}"
              </p>
            </div>

            {/* Fix with Listing Builder Primary CTA */}
            <button
              onClick={handleFixWithListingBuilder}
              disabled={isFixingWithBuilder}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-bold shadow-xs transition-colors shrink-0 disabled:opacity-50"
            >
              {isFixingWithBuilder ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Preparing Draft Listing...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>Fix with Listing Builder</span>
                  <ArrowRight className="w-4 h-4 ml-1" />
                </>
              )}
            </button>
          </div>

          {/* Side-by-Side Breakdown Matrix */}
          <div className="bg-card rounded-3xl border border-border p-6 shadow-xs space-y-4">
            <h3 className="text-base font-bold text-foreground flex items-center gap-2">
              <Layers className="w-4 h-4 text-primary" />
              <span>Side-by-Side Rubric Breakdown</span>
            </h3>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-border">
                    <th className="py-3 px-4 font-bold text-muted-foreground">Rubric Area (Weight)</th>
                    <th className="py-3 px-4 font-bold text-primary bg-primary/5 rounded-t-xl">
                      Mine ({compareResult.mine.total} pts)
                    </th>
                    {compareResult.competitors.map((c, i) => (
                      <th key={i} className="py-3 px-4 font-bold text-foreground">
                        {c.asin || `Competitor ${i + 1}`} ({c.total} pts)
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {[
                    { area: "Main image click-appeal", max: 20 },
                    { area: "Supporting images story/sequence", max: 25 },
                    { area: "Copy (title/bullets)", max: 20 },
                    { area: "Trust & reviews", max: 15 },
                    { area: "Objection handling & return prevention", max: 10 },
                    { area: "Mobile legibility", max: 10 },
                  ].map((row) => {
                    const myArea = compareResult.mine.breakdown.find((b) => b.area === row.area);
                    const myScore = myArea?.score ?? 0;

                    return (
                      <tr key={row.area} className="hover:bg-surface/50 transition-colors">
                        <td className="py-3.5 px-4 font-semibold text-foreground">
                          <div>{row.area}</div>
                          <div className="text-[10px] text-muted-foreground">Max {row.max} pts</div>
                        </td>

                        {/* Mine score */}
                        <td className="py-3.5 px-4 bg-primary/5 font-mono">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-primary text-sm">{myScore}</span>
                            <span className="text-muted-foreground text-[10px]">/ {row.max}</span>
                          </div>
                          <div className="w-24 h-1.5 rounded-full bg-muted mt-1 overflow-hidden">
                            <div
                              className="h-full bg-primary rounded-full"
                              style={{ width: `${(myScore / row.max) * 100}%` }}
                            />
                          </div>
                        </td>

                        {/* Competitors scores */}
                        {compareResult.competitors.map((comp, i) => {
                          const compArea = comp.breakdown.find((b) => b.area === row.area);
                          const compScore = compArea?.score ?? 0;
                          const winsOverMe = compScore > myScore;

                          return (
                            <td key={i} className="py-3.5 px-4 font-mono">
                              <div className="flex items-center gap-2">
                                <span
                                  className={cn(
                                    "font-bold text-sm",
                                    winsOverMe ? "text-amber-500" : "text-foreground"
                                  )}
                                >
                                  {compScore}
                                </span>
                                <span className="text-muted-foreground text-[10px]">/ {row.max}</span>
                                {winsOverMe && (
                                  <span className="text-[10px] text-amber-500 font-sans font-bold">
                                    (+{compScore - myScore})
                                  </span>
                                )}
                              </div>
                              <div className="w-24 h-1.5 rounded-full bg-muted mt-1 overflow-hidden">
                                <div
                                  className={cn(
                                    "h-full rounded-full",
                                    winsOverMe ? "bg-amber-500" : "bg-muted-foreground"
                                  )}
                                  style={{ width: `${(compScore / row.max) * 100}%` }}
                                />
                              </div>
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section 1: Where You Lose */}
          <div className="bg-card rounded-3xl border border-border p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                  <TrendingDown className="w-4 h-4 text-amber-500" />
                  <span>Where You Lose ({compareResult.whereYouLose.length} Areas)</span>
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Specific conversion areas where a competitor scores higher than yours, and the exact bullet or claim behind it.
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-500 border border-amber-500/20">
                Action Required
              </span>
            </div>

            {compareResult.whereYouLose.length === 0 ? (
              <div className="p-6 rounded-2xl bg-surface border border-border text-center text-xs text-muted-foreground">
                <CheckCircle2 className="w-8 h-8 text-primary mx-auto mb-2" />
                <p className="font-bold text-foreground">You lead across all rubric areas!</p>
                <p className="mt-0.5">None of the compared competitors score higher than your listing.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {compareResult.whereYouLose.map((item, idx) => (
                  <div
                    key={idx}
                    className="p-5 rounded-2xl bg-surface border border-border space-y-3 shadow-2xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h4 className="text-sm font-bold text-foreground">{item.area}</h4>
                        <span className="text-[11px] text-muted-foreground">
                          {item.competitorRole} • {item.competitorTitle.slice(0, 45)}...
                        </span>
                      </div>
                      <span className="px-2 py-0.5 rounded text-[11px] font-bold bg-destructive/10 text-destructive border border-destructive/20 font-mono">
                        -{item.delta} pts behind
                      </span>
                    </div>

                    <div className="p-3 rounded-xl bg-card border border-border text-xs space-y-1">
                      <span className="font-semibold text-foreground text-[11px] block">
                        Why Competitor Wins:
                      </span>
                      <p className="text-muted-foreground leading-relaxed text-[11px]">
                        {item.competitorWhy}
                      </p>
                    </div>

                    <div className="p-3 rounded-xl bg-card border border-border text-xs space-y-1">
                      <span className="font-semibold text-primary text-[11px] block">
                        Competitor Claim / Bullet Behind Score:
                      </span>
                      <p className="text-foreground leading-relaxed text-[11px] italic font-serif">
                        "{item.winningClaimOrBullet}"
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Section 2: Claims You Don't Make */}
          <div className="bg-card rounded-3xl border border-border p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-primary" />
                  <span>Claims You Don't Make ({compareResult.claimsYouDontMake.length} Discovered)</span>
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Claims found on competitor listings that yours doesn't mention. Never suggested without Brand Profile proof.
                </p>
              </div>
            </div>

            {compareResult.claimsYouDontMake.length === 0 ? (
              <div className="p-6 rounded-2xl bg-surface border border-border text-center text-xs text-muted-foreground">
                <CheckCircle2 className="w-8 h-8 text-primary mx-auto mb-2" />
                <p className="font-bold text-foreground">No missing claims detected</p>
                <p className="mt-0.5">Your listing already covers the primary claims leveraged by competitors.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {compareResult.claimsYouDontMake.map((claim, idx) => (
                  <div
                    key={idx}
                    className="p-5 rounded-2xl bg-surface border border-border space-y-3 shadow-2xs flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={cn(
                            "px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase",
                            claim.status === "allowed"
                              ? "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20"
                              : "bg-amber-500/10 text-amber-500 border border-amber-500/20"
                          )}
                        >
                          {claim.label}
                        </span>
                        <span className="text-[10px] text-muted-foreground">
                          Found in {claim.foundInCompetitor.slice(0, 30)}...
                        </span>
                      </div>

                      <h4 className="text-sm font-bold text-foreground">
                        "{claim.claim}"
                      </h4>

                      <p className="text-xs text-muted-foreground leading-relaxed">
                        {claim.guidance}
                      </p>
                    </div>

                    <div className="pt-2 border-t border-border flex items-center justify-between text-[11px]">
                      <span className="text-muted-foreground">
                        Brand Allowed List: {claim.isAllowedByBrand ? "Verified" : "Unverified"}
                      </span>
                      {claim.status === "allowed" ? (
                        <span className="text-primary font-semibold flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" />
                          <span>Safe to Use</span>
                        </span>
                      ) : (
                        <span className="text-amber-500 font-semibold flex items-center gap-1">
                          <ShieldAlert className="w-3.5 h-3.5" />
                          <span>Needs Proof</span>
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Manual Input Modal for Fallback */}
      {manualSlotId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-card border border-border rounded-3xl max-w-xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h3 className="text-base font-bold text-foreground">
                  Paste Details Manually ({manualSlotId === "mine" ? "My Listing" : "Competitor"})
                </h3>
                <p className="text-xs text-muted-foreground">
                  Amazon blocked automated fetching. Paste product details below to proceed with grading.
                </p>
              </div>
              <button
                onClick={() => setManualSlotId(null)}
                className="p-1 rounded-lg text-muted-foreground hover:bg-muted"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-foreground">Product Title *</label>
                <input
                  type="text"
                  value={manualForm.title}
                  onChange={(e) => setManualForm({ ...manualForm, title: e.target.value })}
                  placeholder="e.g. Example Office Chair with Lumbar Support"
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-foreground">Brand</label>
                  <input
                    type="text"
                    value={manualForm.brand}
                    onChange={(e) => setManualForm({ ...manualForm, brand: e.target.value })}
                    className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-foreground"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-foreground">Price</label>
                  <input
                    type="text"
                    value={manualForm.price}
                    onChange={(e) => setManualForm({ ...manualForm, price: e.target.value })}
                    className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-foreground"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="font-semibold text-foreground">Total Review Count</label>
                  <input
                    type="number"
                    value={manualForm.reviewCount}
                    onChange={(e) => setManualForm({ ...manualForm, reviewCount: Number(e.target.value) || 0 })}
                    className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-foreground"
                  />
                </div>
                <div className="space-y-1">
                  <label className="font-semibold text-foreground">Star Rating (0-5)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="1"
                    max="5"
                    value={manualForm.rating}
                    onChange={(e) => setManualForm({ ...manualForm, rating: Number(e.target.value) || 4.5 })}
                    className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-foreground"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-foreground">Key Bullet Points (One per line)</label>
                <textarea
                  rows={4}
                  value={manualForm.bullets}
                  onChange={(e) => setManualForm({ ...manualForm, bullets: e.target.value })}
                  placeholder="Paste 5 bullet points here..."
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-foreground"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-foreground">Description</label>
                <textarea
                  rows={3}
                  value={manualForm.description}
                  onChange={(e) => setManualForm({ ...manualForm, description: e.target.value })}
                  placeholder="Optional product description..."
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-foreground"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-border">
              <button
                onClick={() => setManualSlotId(null)}
                className="px-4 py-2 rounded-xl border border-border text-xs font-semibold text-foreground hover:bg-muted"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveManualForm}
                disabled={!manualForm.title.trim()}
                className="px-5 py-2 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold disabled:opacity-50"
              >
                Save Details
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
