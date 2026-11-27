"use client";

import React, { useState, useEffect } from "react";
import {
  Star,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  Plus,
  AlertCircle,
  CheckCircle2,
  Info,
  ChevronDown,
  ChevronUp,
  MessageSquare,
  HelpCircle,
  ShieldAlert,
  Layers,
  Sparkles,
  ExternalLink,
  Loader2,
} from "lucide-react";
import { FileDropzone } from "@/components/ui/file-dropzone";

interface ReviewItem {
  id: string;
  productId: string;
  source: "scraped" | "manual" | "csv";
  isCompetitor: boolean;
  rating: number | null;
  title: string | null;
  body: string;
  reviewDate: string | null;
  verifiedPurchase: boolean;
  helpfulVotes: number;
  country: string | null;
  createdAt: string;
}

interface ReviewsPanelProps {
  productId: string;
  asin?: string | null;
  marketplace?: string | null;
  onReviewsUpdated?: () => void;
}

export function ReviewsPanel({
  productId,
  asin,
  marketplace = "IN",
  onReviewsUpdated,
}: ReviewsPanelProps) {
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [stats, setStats] = useState<any>({
    total: 0,
    productReviewsCount: 0,
    competitorReviewsCount: 0,
    averageRating: null,
    ratingBreakdown: { "5": 0, "4": 0, "3": 0, "2": 0, "1": 0 },
    customersSay: null,
    qa: [],
  });

  const [loading, setLoading] = useState(true);
  const [rescraping, setRescraping] = useState(false);
  const [statusNotice, setStatusNotice] = useState<{ type: "success" | "warning" | "error"; message: string } | null>(null);

  // Filter & Search states
  const [searchTerm, setSearchTerm] = useState("");
  const [filterRating, setFilterRating] = useState<string>("ALL");
  const [filterSource, setFilterSource] = useState<string>("ALL");
  const [filterAudience, setFilterAudience] = useState<"all" | "product" | "competitor">("all");

  // Add reviews drawer
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [addMode, setAddMode] = useState<"csv" | "paste">("csv");
  const [manualText, setManualText] = useState("");
  const [isCompetitorUpload, setIsCompetitorUpload] = useState(false);
  const [uploadingReviews, setUploadingReviews] = useState(false);

  // Competitor ASINs
  const [competitors, setCompetitors] = useState<any[]>([]);
  const [newCompetitorAsin, setNewCompetitorAsin] = useState("");
  const [scrapingCompetitor, setScrapingCompetitor] = useState(false);

  // QA Accordion
  const [showQA, setShowQA] = useState(false);

  const loadReviewsAndStats = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/products/${productId}/reviews`);
      if (res.ok) {
        const data = await res.json();
        setReviews(data.reviews || []);
        if (data.stats) setStats(data.stats);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  const loadCompetitors = async () => {
    try {
      const res = await fetch(`/api/products/${productId}/competitors`);
      if (res.ok) {
        const data = await res.json();
        setCompetitors(data.competitors || []);
      }
    } catch {}
  };

  useEffect(() => {
    if (productId) {
      loadReviewsAndStats();
      loadCompetitors();
    }
  }, [productId]);

  const handleRescrape = async () => {
    setRescraping(true);
    setStatusNotice(null);

    try {
      const res = await fetch(`/api/products/${productId}/rescrape`, {
        method: "POST",
      });
      const data = await res.json();

      if (!data.success) {
        setStatusNotice({
          type: "warning",
          message: data.message || "Failed to re-scrape Amazon reviews.",
        });
      } else {
        if (data.loginWallMessage) {
          setStatusNotice({
            type: "warning",
            message: data.loginWallMessage,
          });
        } else {
          setStatusNotice({
            type: "success",
            message: `Successfully collected reviews! (${data.inserted} new added, ${data.totalReviews} total).`,
          });
        }
        await loadReviewsAndStats();
        if (onReviewsUpdated) onReviewsUpdated();
      }
    } catch (err: any) {
      setStatusNotice({
        type: "error",
        message: "Error connecting to scraper: " + err.message,
      });
    } finally {
      setRescraping(false);
    }
  };

  const handleDeleteReview = async (reviewId: string) => {
    if (!confirm("Are you sure you want to delete this review?")) return;
    try {
      const res = await fetch(`/api/products/${productId}/reviews/${reviewId}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setReviews(reviews.filter((r) => r.id !== reviewId));
        await loadReviewsAndStats();
        if (onReviewsUpdated) onReviewsUpdated();
      }
    } catch {}
  };

  const handleCsvFilesChange = async (files: File[]) => {
    if (files.length === 0) return;
    const file = files[0];
    const text = await file.text();

    setUploadingReviews(true);
    setStatusNotice(null);

    try {
      const res = await fetch(`/api/products/${productId}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          csvText: text,
          source: "csv",
          isCompetitor: isCompetitorUpload,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setStatusNotice({
          type: "success",
          message: `Imported ${data.inserted} reviews from CSV (${data.skipped} duplicates skipped).`,
        });
        setIsAddOpen(false);
        await loadReviewsAndStats();
        if (onReviewsUpdated) onReviewsUpdated();
      } else {
        setStatusNotice({
          type: "error",
          message: data.error || "Failed to parse CSV file.",
        });
      }
    } catch (err: any) {
      setStatusNotice({ type: "error", message: err.message });
    } finally {
      setUploadingReviews(false);
    }
  };

  const handleManualPasteSubmit = async () => {
    if (!manualText.trim()) return;

    setUploadingReviews(true);
    setStatusNotice(null);

    try {
      const res = await fetch(`/api/products/${productId}/reviews`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          manualText: manualText.trim(),
          source: "manual",
          isCompetitor: isCompetitorUpload,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setStatusNotice({
          type: "success",
          message: `Added ${data.inserted} manual reviews (${data.skipped} duplicates skipped).`,
        });
        setManualText("");
        setIsAddOpen(false);
        await loadReviewsAndStats();
        if (onReviewsUpdated) onReviewsUpdated();
      } else {
        setStatusNotice({ type: "error", message: data.error || "Failed to add reviews." });
      }
    } catch (err: any) {
      setStatusNotice({ type: "error", message: err.message });
    } finally {
      setUploadingReviews(false);
    }
  };

  const handleAddCompetitor = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanAsin = newCompetitorAsin.trim().toUpperCase();
    if (!cleanAsin) return;

    setScrapingCompetitor(true);
    setStatusNotice(null);

    try {
      const res = await fetch(`/api/products/${productId}/competitors`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ asin: cleanAsin }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setCompetitors(data.competitors || []);
        setNewCompetitorAsin("");
        if (data.loginWallMessage) {
          setStatusNotice({ type: "warning", message: data.loginWallMessage });
        } else {
          setStatusNotice({
            type: "success",
            message: `Competitor ${cleanAsin} added! Scraped ${data.insertedReviewsCount} competitor reviews.`,
          });
        }
        await loadReviewsAndStats();
        if (onReviewsUpdated) onReviewsUpdated();
      } else {
        setStatusNotice({ type: "error", message: data.error || "Failed to add competitor." });
      }
    } catch (err: any) {
      setStatusNotice({ type: "error", message: err.message });
    } finally {
      setScrapingCompetitor(false);
    }
  };

  const handleRemoveCompetitor = async (competitorAsin: string) => {
    if (!confirm(`Remove competitor ${competitorAsin}?`)) return;
    try {
      const res = await fetch(
        `/api/products/${productId}/competitors?asin=${encodeURIComponent(competitorAsin)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        const data = await res.json();
        setCompetitors(data.competitors || []);
        await loadReviewsAndStats();
        if (onReviewsUpdated) onReviewsUpdated();
      }
    } catch {}
  };

  // Filter reviews
  const filteredReviews = reviews.filter((r) => {
    if (filterAudience === "product" && r.isCompetitor) return false;
    if (filterAudience === "competitor" && !r.isCompetitor) return false;

    if (filterRating !== "ALL") {
      const targetStar = parseInt(filterRating, 10);
      if (Math.round(r.rating || 5) !== targetStar) return false;
    }

    if (filterSource !== "ALL" && r.source !== filterSource) return false;

    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const inTitle = (r.title || "").toLowerCase().includes(q);
      const inBody = (r.body || "").toLowerCase().includes(q);
      return inTitle || inBody;
    }

    return true;
  });

  const ratingBreakdown = stats.ratingBreakdown || { "5": 0, "4": 0, "3": 0, "2": 0, "1": 0 };

  return (
    <div className="space-y-6">
      {/* Top Banner / Status Notices */}
      {statusNotice && (
        <div
          className={`rounded-2xl border p-4 text-xs flex items-start gap-3 shadow-xs ${
            statusNotice.type === "success"
              ? "border-success/30 bg-success/10 text-success"
              : statusNotice.type === "warning"
              ? "border-warning/30 bg-warning/10 text-warning"
              : "border-destructive/30 bg-destructive/10 text-destructive"
          }`}
        >
          {statusNotice.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-success mt-0.5" />
          ) : statusNotice.type === "warning" ? (
            <AlertCircle className="h-4 w-4 shrink-0 text-warning mt-0.5" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0 text-destructive mt-0.5" />
          )}
          <div className="flex-1 font-medium leading-relaxed">{statusNotice.message}</div>
          <button
            onClick={() => setStatusNotice(null)}
            className="text-muted-foreground hover:text-foreground"
          >
            ✕
          </button>
        </div>
      )}

      {/* Main Reviews Summary Card */}
      <div className="rounded-2xl border border-border bg-card p-6 shadow-xs space-y-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-border pb-5">
          <div>
            <div className="flex items-center gap-2.5">
              <h3 className="text-lg font-bold text-foreground">Customer Reviews & Sentiment</h3>
              <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-bold text-primary border border-primary/20">
                {stats.total} Total ({stats.productReviewsCount} Product, {stats.competitorReviewsCount} Competitor)
              </span>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Scraped from Amazon without signing in, merged with your manual pastes or CSV uploads.
            </p>
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsAddOpen(!isAddOpen)}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-foreground hover:bg-muted shadow-xs transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add / Upload Reviews</span>
            </button>

            <button
              type="button"
              onClick={handleRescrape}
              disabled={rescraping}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground shadow-xs hover:bg-primary-hover disabled:opacity-50 transition-colors"
            >
              {rescraping ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Re-scraping Amazon...</span>
                </>
              ) : (
                <>
                  <RefreshCw className="h-3.5 w-3.5" />
                  <span>Re-scrape reviews</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Rating Breakdown Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-center">
          {/* Average Rating Block */}
          <div className="flex flex-col items-center justify-center rounded-2xl bg-muted/50 p-5 border border-border text-center">
            <span className="text-4xl font-black text-foreground tracking-tight">
              {stats.averageRating ? stats.averageRating.toFixed(1) : "—"}
            </span>
            <div className="flex items-center gap-1 mt-1 text-warning">
              {[1, 2, 3, 4, 5].map((s) => (
                <Star
                  key={s}
                  className={`h-4 w-4 ${
                    stats.averageRating && stats.averageRating >= s
                      ? "fill-warning text-warning"
                      : stats.averageRating && stats.averageRating >= s - 0.5
                      ? "fill-warning/50 text-warning"
                      : "text-muted-foreground/30"
                  }`}
                />
              ))}
            </div>
            <span className="text-[11px] font-medium text-muted-foreground mt-1.5">
              Based on {stats.productReviewsCount} verified & collected reviews
            </span>
          </div>

          {/* 5-Star Breakdown Progress Bars */}
          <div className="lg:col-span-2 space-y-2">
            {[5, 4, 3, 2, 1].map((star) => {
              const pct = ratingBreakdown[String(star)] || 0;
              return (
                <div key={star} className="flex items-center gap-3 text-xs">
                  <span className="w-12 font-semibold text-muted-foreground flex items-center gap-1 shrink-0">
                    {star} star
                  </span>
                  <div className="h-2.5 flex-1 rounded-full bg-muted overflow-hidden">
                    <div
                      className={`h-full transition-all duration-500 rounded-full ${
                        star === 5
                          ? "bg-success"
                          : star === 4
                          ? "bg-success/80"
                          : star === 3
                          ? "bg-warning"
                          : star === 2
                          ? "bg-primary"
                          : "bg-destructive"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-10 text-right font-mono text-[11px] text-muted-foreground font-semibold">
                    {pct}%
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Amazon "Customers Say" Insight */}
        {stats.customersSay && (
          <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4 space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold text-primary uppercase tracking-wider">
              <Sparkles className="h-4 w-4 text-primary" />
              <span>Amazon AI "Customers Say" Summary</span>
            </div>
            <p className="text-xs text-foreground font-medium leading-relaxed">
              {stats.customersSay}
            </p>
          </div>
        )}

        {/* Visible Q&As Section */}
        {stats.qa && stats.qa.length > 0 && (
          <div className="border border-border rounded-xl overflow-hidden">
            <button
              type="button"
              onClick={() => setShowQA(!showQA)}
              className="w-full flex items-center justify-between p-3.5 bg-muted/60 hover:bg-muted text-xs font-bold text-foreground transition-colors"
            >
              <span className="flex items-center gap-2">
                <HelpCircle className="h-4 w-4 text-muted-foreground" />
                Customer Questions & Answers ({stats.qa.length})
              </span>
              {showQA ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
            </button>
            {showQA && (
              <div className="p-4 space-y-3 bg-card divide-y divide-border">
                {stats.qa.map((item: any, i: number) => (
                  <div key={i} className="pt-2.5 first:pt-0 space-y-1 text-xs">
                    <p className="font-bold text-foreground">Q: {item.question}</p>
                    <p className="text-muted-foreground pl-4 border-l-2 border-primary/30">
                      A: {item.answer}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Competitor ASINs Card (up to 3 competitor ASINs) */}
      <div className="rounded-2xl border border-border bg-card p-6 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <h4 className="text-xs font-bold text-foreground uppercase tracking-wider">
                Competitor Intelligence (up to 3 ASINs)
              </h4>
              <span className="rounded-full bg-muted text-muted-foreground font-semibold px-2 py-0.5 text-[11px] border border-border">
                {competitors.length} / 3 ASINs
              </span>
            </div>
            <p className="text-[11px] text-muted-foreground mt-0.5">
              Scrape visible reviews of key competitors to discover flaws and customer complaints (fed to Deep Strategy as competitor gaps).
            </p>
          </div>

          {/* Add Competitor Input */}
          {competitors.length < 3 && (
            <form onSubmit={handleAddCompetitor} className="flex items-center gap-2">
              <input
                type="text"
                placeholder="Competitor ASIN (e.g. B09XYZ...)"
                value={newCompetitorAsin}
                onChange={(e) => setNewCompetitorAsin(e.target.value)}
                maxLength={12}
                disabled={scrapingCompetitor}
                className="w-44 rounded-xl border border-border bg-card px-3 py-1.5 text-xs text-foreground focus:border-primary focus:outline-none"
              />
              <button
                type="submit"
                disabled={scrapingCompetitor || !newCompetitorAsin.trim()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground shadow-xs hover:bg-primary-hover disabled:opacity-50 transition-colors shrink-0"
              >
                {scrapingCompetitor ? (
                  <>
                    <Loader2 className="h-3 w-3 animate-spin" />
                    <span>Scraping...</span>
                  </>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" />
                    <span>Scrape Competitor</span>
                  </>
                )}
              </button>
            </form>
          )}
        </div>

        {/* Competitor Chips */}
        {competitors.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            {competitors.map((c: any, idx: number) => {
              const asinCode = typeof c === "string" ? c : c.asin;
              const title = typeof c === "object" ? c.title : "";
              const count = reviews.filter((r) => r.isCompetitor && (r.title || "").includes(asinCode)).length;

              return (
                <div
                  key={idx}
                  className="rounded-xl border border-border bg-muted/40 p-3 flex items-start justify-between gap-2 text-xs"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-1.5 font-bold text-foreground">
                      <span className="font-mono text-xs">{asinCode}</span>
                      {c.rating && (
                        <span className="text-[11px] font-normal text-warning">
                          ★ {c.rating.toFixed(1)}
                        </span>
                      )}
                    </div>
                    {title && title !== asinCode && (
                      <p className="text-[11px] text-muted-foreground line-clamp-1">{title}</p>
                    )}
                    <span className="text-[10px] text-muted-foreground/80 block">
                      {count > 0 ? `${count} reviews collected` : "Competitor tracked"}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemoveCompetitor(asinCode)}
                    className="text-muted-foreground hover:text-destructive p-1"
                    title="Remove competitor"
                  >
                    ✕
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-muted-foreground/60 italic">
            No competitor ASINs tracked yet. Add up to 3 competitors to uncover competitor gaps.
          </p>
        )}
      </div>

      {/* Add / Upload Reviews Drawer */}
      {isAddOpen && (
        <div className="rounded-2xl border border-primary/20 bg-card p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h4 className="text-xs font-bold text-foreground uppercase tracking-wider flex items-center gap-2">
              <Upload className="h-4 w-4 text-primary" />
              Add Customer Reviews (Merge with Scraped)
            </h4>

            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 text-xs font-medium text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={isCompetitorUpload}
                  onChange={(e) => setIsCompetitorUpload(e.target.checked)}
                  className="rounded border-border text-primary focus:ring-primary"
                />
                <span>Label as Competitor Reviews</span>
              </label>

              <button
                type="button"
                onClick={() => setIsAddOpen(false)}
                className="text-muted-foreground hover:text-foreground text-xs font-bold"
              >
                ✕ Close
              </button>
            </div>
          </div>

          {/* Toggle CSV vs Paste */}
          <div className="inline-flex rounded-xl bg-muted p-1 border border-border">
            <button
              type="button"
              onClick={() => setAddMode("csv")}
              className={`rounded-lg px-3.5 py-1 text-xs font-semibold transition-all ${
                addMode === "csv" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Upload CSV File
            </button>
            <button
              type="button"
              onClick={() => setAddMode("paste")}
              className={`rounded-lg px-3.5 py-1 text-xs font-semibold transition-all ${
                addMode === "paste" ? "bg-card text-foreground shadow-xs" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Paste Reviews Manually
            </button>
          </div>

          {addMode === "csv" ? (
            <div className="space-y-2">
              <p className="text-[11px] text-muted-foreground">
                Supports standard review exports (columns: rating, title, body, date). Duplicates are automatically removed.
              </p>
              <FileDropzone
                onFilesChange={handleCsvFilesChange}
                accept=".csv, text/csv, text/plain"
                maxFiles={1}
                maxSizeMb={10}
                label="Drop reviews CSV file here, or click to browse"
                sublabel="CSV files up to 10MB supported"
                disabled={uploadingReviews}
              />
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-[11px] text-muted-foreground">
                Paste raw review texts. Separate multiple reviews with <code className="bg-muted px-1 py-0.5 rounded text-[10px] border border-border">---</code> or double line breaks. Format like <code className="bg-muted px-1 py-0.5 rounded text-[10px] border border-border">[Rating: 5/5] Title: Body</code>.
              </p>
              <textarea
                rows={5}
                placeholder="[Rating: 5/5] Best product ever: Extremely high quality green froth with zero bitter aftertaste. Whisks like a dream!&#10;---&#10;[Rating: 2/5] Dented container: Great powder quality but the metal tin was slightly dented upon arrival."
                value={manualText}
                onChange={(e) => setManualText(e.target.value)}
                className="w-full rounded-xl border border-border bg-card p-3 text-xs text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none"
              />
              <button
                type="button"
                onClick={handleManualPasteSubmit}
                disabled={uploadingReviews || !manualText.trim()}
                className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-xs font-semibold text-primary-foreground shadow-xs hover:bg-primary-hover disabled:opacity-50 transition-colors"
              >
                {uploadingReviews ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Importing...</span>
                  </>
                ) : (
                  <>
                    <Plus className="h-3.5 w-3.5" />
                    <span>Save & Merge Reviews</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Reviews Filter & Search Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-border bg-card p-4 shadow-xs">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search reviews by keyword..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full rounded-xl border border-border bg-card pl-9 pr-3 py-1.5 text-xs text-foreground placeholder:text-muted-foreground/60 focus:border-primary focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Audience Filter (All / Product / Competitor) */}
          <select
            value={filterAudience}
            onChange={(e) => setFilterAudience(e.target.value as any)}
            className="rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground focus:border-primary focus:outline-none"
          >
            <option value="all">All Audiences</option>
            <option value="product">Product Only ({stats.productReviewsCount})</option>
            <option value="competitor">Competitor Only ({stats.competitorReviewsCount})</option>
          </select>

          {/* Star Filter */}
          <select
            value={filterRating}
            onChange={(e) => setFilterRating(e.target.value)}
            className="rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground focus:border-primary focus:outline-none"
          >
            <option value="ALL">All Star Ratings</option>
            <option value="5">5 Stars only</option>
            <option value="4">4 Stars only</option>
            <option value="3">3 Stars only</option>
            <option value="2">2 Stars only</option>
            <option value="1">1 Star only</option>
          </select>

          {/* Source Filter */}
          <select
            value={filterSource}
            onChange={(e) => setFilterSource(e.target.value)}
            className="rounded-xl border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground focus:border-primary focus:outline-none"
          >
            <option value="ALL">All Sources</option>
            <option value="scraped">Scraped only</option>
            <option value="manual">Manual only</option>
            <option value="csv">CSV only</option>
          </select>
        </div>
      </div>

      {/* Review Cards List */}
      <div className="space-y-3">
        {filteredReviews.length > 0 ? (
          filteredReviews.map((r) => (
            <div
              key={r.id}
              className={`rounded-2xl border p-4.5 bg-card shadow-xs transition-all hover:border-primary/40 space-y-2 ${
                r.isCompetitor ? "border-primary/20 bg-primary/5" : "border-border"
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {/* Stars */}
                  <div className="flex items-center gap-0.5 text-warning">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`h-3.5 w-3.5 ${
                          (r.rating || 5) >= s ? "fill-warning text-warning" : "text-muted-foreground/30"
                        }`}
                      />
                    ))}
                  </div>

                  {/* Title */}
                  {r.title && (
                    <span className="font-bold text-xs text-foreground leading-snug">
                      {r.title}
                    </span>
                  )}
                </div>

                {/* Badges & Delete */}
                <div className="flex items-center gap-1.5">
                  {r.isCompetitor && (
                    <span className="rounded-full bg-primary/15 text-primary px-2 py-0.5 text-[10px] font-bold">
                      Competitor
                    </span>
                  )}

                  <span className="rounded-full bg-muted text-muted-foreground border border-border px-2 py-0.5 text-[10px] font-semibold uppercase">
                    {r.source}
                  </span>

                  {r.verifiedPurchase && (
                    <span className="rounded-full bg-success/15 text-success border border-success/30 px-2 py-0.5 text-[10px] font-semibold">
                      Verified
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => handleDeleteReview(r.id)}
                    className="rounded-lg p-1 text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors ml-1"
                    title="Delete review"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              {/* Body */}
              <p className="text-xs text-foreground leading-relaxed font-normal whitespace-pre-line">
                {r.body}
              </p>

              {/* Footer Meta */}
              <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-1">
                <span>
                  {r.reviewDate || new Date(r.createdAt).toLocaleDateString()}
                  {r.country && ` • ${r.country}`}
                </span>
                {r.helpfulVotes > 0 && (
                  <span>
                    {r.helpfulVotes} customer{r.helpfulVotes === 1 ? "" : "s"} found this helpful
                  </span>
                )}
              </div>
            </div>
          ))
        ) : (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card p-12 text-center shadow-xs">
            <MessageSquare className="h-10 w-10 text-muted-foreground/40" />
            <h4 className="mt-3 text-sm font-bold text-foreground">No customer reviews found</h4>
            <p className="mt-1 text-xs text-muted-foreground max-w-sm">
              Click <strong>"Re-scrape reviews"</strong> to fetch reviews directly from Amazon or upload a CSV above.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
