"use client";

import React, { useState, useEffect } from "react";
import {
  FileText,
  Sparkles,
  RefreshCw,
  Copy,
  Check,
  AlertTriangle,
  History,
  Save,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  ShieldAlert,
  ArrowRight,
  RotateCcw,
  Tag,
  Key,
  Download,
  Info,
  Zap,
} from "lucide-react";
import {
  FullCopyResult,
  ListingCopy,
  CopyVersion,
  countBytes,
  checkClaimsInCopy,
  getDisplayTitle,
} from "@/server/services/copy-types";

interface CopyStepViewProps {
  listingId: string;
  product: any;
  brand?: any;
  initialCopy?: FullCopyResult | null;
  onCopyUpdated?: (updated: FullCopyResult) => void;
}

export function CopyStepView({
  listingId,
  product,
  brand,
  initialCopy,
  onCopyUpdated,
}: CopyStepViewProps) {
  const [copyResult, setCopyResult] = useState<FullCopyResult | null>(initialCopy || null);

  // Platform resolution
  const platform = (product?.platform || "amazon").toLowerCase();
  const isNonAmazon = platform === "shopify" || platform === "tiktok_shop" || platform === "walmart";

  // Configurable limits & default format from Settings
  const [defaultFormatSetting, setDefaultFormatSetting] = useState<"amazon_2026" | "classic_200">("amazon_2026");
  const [classicLimit, setClassicLimit] = useState(200);
  const [nameLimit, setNameLimit] = useState(75);
  const [highlightsLimit, setHighlightsLimit] = useState(125);

  // Active Title Format Tab
  const [activeFormatTab, setActiveFormatTab] = useState<"amazon_2026" | "classic_200">(
    isNonAmazon ? "classic_200" : "amazon_2026"
  );

  const [formData, setFormData] = useState<ListingCopy>({
    format: isNonAmazon ? "classic_200" : "amazon_2026",
    amazon_2026: {
      item_name: initialCopy?.current?.amazon_2026?.item_name || "",
      item_highlights: initialCopy?.current?.amazon_2026?.item_highlights || "",
    },
    classic: {
      long_title: initialCopy?.current?.classic?.long_title || initialCopy?.current?.title || "",
    },
    title: initialCopy?.current?.title || "",
    bullets: initialCopy?.current?.bullets || ["", "", "", "", ""],
    description: initialCopy?.current?.description || "",
    backend_search_terms: initialCopy?.current?.backend_search_terms || "",
    keywords_used: initialCopy?.current?.keywords_used || [],
    claims_needing_verification: initialCopy?.current?.claims_needing_verification || [],
  });

  const [loading, setLoading] = useState(false);
  const [regeneratingField, setRegeneratingField] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  // Load Title Settings & Overrides
  useEffect(() => {
    fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        if (data.defaultTitleFormat) {
          setDefaultFormatSetting(data.defaultTitleFormat);
          if (!initialCopy?.current?.format) {
            setActiveFormatTab(isNonAmazon ? "classic_200" : data.defaultTitleFormat);
          }
        }
        if (data.classicTitleLimit) setClassicLimit(data.classicTitleLimit);
        if (data.amazon2026ItemNameLimit) setNameLimit(data.amazon2026ItemNameLimit);
        if (data.amazon2026HighlightsLimit) setHighlightsLimit(data.amazon2026HighlightsLimit);

        // Check overrides for this marketplace/category
        if (data.titleOverridesJson) {
          try {
            const overrides = JSON.parse(data.titleOverridesJson);
            const mp = (product?.marketplace || "IN").toUpperCase();
            const cat = product?.category || "";
            const match = overrides[mp] || overrides[cat];
            if (match) {
              if (match.classic) setClassicLimit(match.classic);
              if (match.itemName) setNameLimit(match.itemName);
              if (match.highlights) setHighlightsLimit(match.highlights);
            }
          } catch {}
        }
      })
      .catch(() => {});
  }, [product?.marketplace, product?.category, isNonAmazon, initialCopy]);

  // Sync state when initialCopy changes
  useEffect(() => {
    if (initialCopy?.current) {
      setCopyResult(initialCopy);
      const curr = initialCopy.current;
      setFormData({
        format: curr.format || (isNonAmazon ? "classic_200" : defaultFormatSetting),
        amazon_2026: {
          item_name: curr.amazon_2026?.item_name || "",
          item_highlights: curr.amazon_2026?.item_highlights || "",
        },
        classic: {
          long_title: curr.classic?.long_title || curr.title || "",
        },
        title: curr.title || "",
        bullets: curr.bullets?.length === 5 ? curr.bullets : ["", "", "", "", ""],
        description: curr.description || "",
        backend_search_terms: curr.backend_search_terms || "",
        keywords_used: curr.keywords_used || [],
        claims_needing_verification: curr.claims_needing_verification || [],
      });
      if (curr.format) {
        setActiveFormatTab(curr.format);
      }
    }
  }, [initialCopy, isNonAmazon, defaultFormatSetting]);

  // Brand rules
  let bannedWords: string[] = [];
  try {
    if (brand?.doNotSayJson) bannedWords = JSON.parse(brand.doNotSayJson);
  } catch {}

  let allowedClaims: string[] = [];
  try {
    if (brand?.certificationsJson) allowedClaims = JSON.parse(brand.certificationsJson);
  } catch {}

  // Live claims analysis
  const liveClaimsAnalysis = checkClaimsInCopy(formData, allowedClaims, bannedWords);

  // Copy text to clipboard
  const handleCopy = (text: string, fieldName: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    setTimeout(() => setCopiedField(null), 2000);
  };

  // Generate / Regenerate Copy
  const handleGenerate = async (fieldToRegenerate: string = "all") => {
    setLoading(true);
    setRegeneratingField(fieldToRegenerate);
    setSaveMessage(null);

    try {
      const res = await fetch(`/api/listings/${listingId}/copy`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fieldToRegenerate,
          currentCopy: {
            ...formData,
            format: activeFormatTab,
          },
        }),
      });

      if (res.ok) {
        const data = await res.json();
        setCopyResult(data.copyResult);
        setFormData(data.copyResult.current);
        if (onCopyUpdated) onCopyUpdated(data.copyResult);
        setSaveMessage(
          fieldToRegenerate === "all"
            ? "Full listing copy (both formats) generated!"
            : fieldToRegenerate === "amazon_2026"
            ? "Generated Amazon 2026 format!"
            : fieldToRegenerate === "classic_200"
            ? "Generated Classic 200 format!"
            : `Regenerated ${fieldToRegenerate.replace("_", " ")}!`
        );
        setTimeout(() => setSaveMessage(null), 3000);
      } else {
        const err = await res.json();
        alert(err.error || "Generation failed");
      }
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setLoading(false);
      setRegeneratingField(null);
    }
  };

  // Save manual edits
  const handleSave = async () => {
    setLoading(true);
    setSaveMessage(null);
    try {
      const payload: ListingCopy = {
        ...formData,
        format: activeFormatTab,
        title: getDisplayTitle(formData, activeFormatTab),
      };

      const res = await fetch(`/api/listings/${listingId}/copy`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          current: payload,
          note: "Manual edit saved",
        }),
      });
      if (res.ok) {
        const data = await res.json();
        setCopyResult(data.copyResult);
        if (onCopyUpdated) onCopyUpdated(data.copyResult);
        setSaveMessage("Copy changes saved successfully!");
        setTimeout(() => setSaveMessage(null), 3000);
      }
    } catch (err: any) {
      alert("Save failed: " + err.message);
    } finally {
      setLoading(false);
    }
  };

  // Revert to historical version
  const handleRevertVersion = (version: CopyVersion) => {
    setFormData(version.copy);
    if (version.format) setActiveFormatTab(version.format);
    setShowHistoryModal(false);
    setSaveMessage(`Reverted to version from ${new Date(version.timestamp).toLocaleTimeString()}`);
    setTimeout(() => setSaveMessage(null), 3000);
  };

  // Live counters
  const itemNameCount = (formData.amazon_2026?.item_name || "").length;
  const highlightsCount = (formData.amazon_2026?.item_highlights || "").length;
  const classicTitleCount = (formData.classic?.long_title || formData.title || "").length;
  const searchTermsByteCount = countBytes(formData.backend_search_terms || "");

  // Check if other format exists
  const hasAmazon2026 = Boolean(formData.amazon_2026?.item_name || formData.amazon_2026?.item_highlights);
  const hasClassic = Boolean(formData.classic?.long_title || formData.title);

  return (
    <div className="space-y-6">
      {/* Rule 4: Bright Mock Data Banner */}
      {(copyResult?.current?.isMock || copyResult?.isMock) && (
        <div className="rounded-2xl bg-amber-500 text-white font-black px-5 py-3 text-sm tracking-wide shadow-md flex items-center justify-between animate-in fade-in">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <span>MOCK DATA, not real AI output</span>
          </div>
          <span className="text-xs font-medium opacity-90 hidden sm:inline">
            Generated using simulated mock data. Configure GEMINI_API_KEY in Settings to run live.
          </span>
        </div>
      )}
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-foreground">Step 2: Listing Copy</h2>
            {copyResult && (
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
                Copy Ready
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-muted-foreground max-w-xl">
            Choose between Amazon 2026 (75 + 125) and Classic (200) title formats. Both variants exist side-by-side on this listing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {copyResult && (
            <>
              {/* Export Links */}
              <a
                href={`/api/listings/${listingId}/export/copy?format=txt`}
                download={`copy_${listingId}.txt`}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-surface transition-colors shadow-xs"
                title="Download copy.txt"
              >
                <Download className="h-3.5 w-3.5 text-muted-foreground" />
                <span>copy.txt</span>
              </a>

              <a
                href={`/api/listings/${listingId}/export/copy?format=json`}
                download={`copy_${listingId}.json`}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-surface transition-colors shadow-xs"
                title="Download copy.json"
              >
                <Download className="h-3.5 w-3.5 text-muted-foreground" />
                <span>copy.json</span>
              </a>

              <button
                type="button"
                onClick={() => setShowHistoryModal(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-2 text-xs font-semibold text-foreground hover:bg-surface transition-colors shadow-xs"
              >
                <History className="h-3.5 w-3.5 text-muted-foreground" />
                <span>History ({copyResult.versions?.length || 1})</span>
              </button>

              <button
                type="button"
                onClick={handleSave}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground hover:bg-surface transition-colors shadow-xs"
              >
                <Save className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Save</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={() => handleGenerate("all")}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {loading && regeneratingField === "all" ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Writing Copy...
              </>
            ) : copyResult ? (
              <>
                <RefreshCw className="h-3.5 w-3.5" />
                Regenerate All Copy
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                Generate Copy
              </>
            )}
          </button>
        </div>
      </div>

      {/* Success Notification */}
      {saveMessage && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>{saveMessage}</span>
        </div>
      )}

      {/* Fallback Model Notice */}
      {(copyResult?.usedFallback || copyResult?.notice) && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 shadow-2xs">
          <Zap className="h-4 w-4 text-amber-600 shrink-0" />
          <span className="font-semibold">Model Notice:</span>
          <span>{copyResult.notice || `Used fallback model: ${copyResult.modelUsed}`}</span>
        </div>
      )}

      {/* Claims Checker Alert Panel */}
      {liveClaimsAnalysis.hasIssues ? (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-5 shadow-sm">
          <div className="flex items-start gap-3">
            <ShieldAlert className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
            <div className="space-y-1.5 flex-1">
              <h4 className="text-xs font-bold text-amber-900 uppercase tracking-wider">
                Claims Checker Notice ({liveClaimsAnalysis.issues.length} detected)
              </h4>
              <p className="text-xs text-amber-800">
                Phrases detected that violate Amazon copy guidelines or your brand's "do not say" list:
              </p>
              <div className="mt-2 space-y-1">
                {liveClaimsAnalysis.issues.map((issue, idx) => (
                  <div key={idx} className="flex items-center gap-2 text-xs text-amber-900">
                    <span className="font-semibold text-amber-700 bg-amber-100/80 rounded px-1.5 py-0.5 text-[10px]">
                      {issue.field}
                    </span>
                    <span>{issue.message}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-2.5 text-xs text-emerald-900">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            <span className="font-medium">
              Claims Checker Passed: No banned phrases, superlatives or unverified medical claims found across either title format.
            </span>
          </div>
          {liveClaimsAnalysis.allowedClaimsMatched.length > 0 && (
            <span className="text-[11px] font-semibold text-emerald-700">
              Matched {liveClaimsAnalysis.allowedClaimsMatched.length} approved brand claims
            </span>
          )}
        </div>
      )}

      {/* Empty State before first generation */}
      {!copyResult && !loading && (
        <div className="flex min-h-[380px] flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card p-12 text-center shadow-sm">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-50 text-primary">
            <FileText className="h-7 w-7" />
          </div>
          <h3 className="mt-4 text-base font-bold text-foreground">No Copy Generated Yet</h3>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground leading-relaxed">
            Generate high-converting listing copy using Prompt 6.4, tailored to your brand voice, with both Amazon 2026 and Classic title formats.
          </p>
          <button
            type="button"
            onClick={() => handleGenerate("all")}
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-primary/90 transition-colors"
          >
            <Sparkles className="h-4 w-4" />
            Generate Listing Copy
          </button>
        </div>
      )}

      {/* Main Copy Editor */}
      {(copyResult || loading) && (
        <div className="space-y-6">
          {/* Title Section with Format Toggle Tabs */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4">
            {/* Format Tabs & Mode Switcher */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-border">
              <div>
                <label className="text-xs font-bold text-foreground uppercase tracking-wider block">
                  Title Format
                </label>
                <span className="text-[11px] text-muted-foreground">
                  Switch between formats or generate the alternative variant side-by-side.
                </span>
              </div>

              {/* Toggle Pills */}
              <div className="inline-flex rounded-full bg-surface p-1 border border-border">
                <button
                  type="button"
                  onClick={() => setActiveFormatTab("amazon_2026")}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
                    activeFormatTab === "amazon_2026"
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Amazon 2026 (75 + 125)
                </button>
                <button
                  type="button"
                  onClick={() => setActiveFormatTab("classic_200")}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-all ${
                    activeFormatTab === "classic_200"
                      ? "bg-card text-foreground shadow-xs"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Classic (200)
                </button>
              </div>
            </div>

            {/* TAB 1: Amazon 2026 (75 + 125) */}
            {activeFormatTab === "amazon_2026" && (
              <div className="space-y-4">
                {/* Format Guidance */}
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground font-medium">
                    New Amazon structured title standard: clean brand + item name, accompanied by comma-separated highlights.
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleGenerate("amazon_2026")}
                      disabled={loading}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                    >
                      <RefreshCw className={`h-3 w-3 ${regeneratingField === "amazon_2026" ? "animate-spin" : ""}`} />
                      <span>{hasAmazon2026 ? "Regenerate Amazon 2026" : "Generate this format"}</span>
                    </button>
                    {!hasClassic && (
                      <button
                        type="button"
                        onClick={() => handleGenerate("classic_200")}
                        disabled={loading}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground hover:underline border-l pl-2"
                      >
                        <Sparkles className="h-3 w-3 text-primary" />
                        <span>Generate other format (Classic)</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Subfield 1: Item Name (<= 75 chars) */}
                <div className="space-y-1.5 rounded-xl border border-border bg-surface/50 p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-foreground">
                        Item Name (Brand + Product Type)
                      </span>
                      <span className="text-[11px] text-muted-foreground block">
                        Clean core title without spammy keyword stuffing.
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`font-mono text-xs font-bold px-2 py-0.5 rounded-full ${
                          itemNameCount <= nameLimit * 0.9
                            ? "bg-surface text-foreground"
                            : itemNameCount <= nameLimit
                            ? "bg-amber-100 text-amber-800"
                            : "bg-red-100 text-red-700 font-extrabold"
                        }`}
                      >
                        {itemNameCount} / {nameLimit} chars
                      </span>

                      <button
                        type="button"
                        onClick={() => handleCopy(formData.amazon_2026?.item_name || "", "item_name")}
                        className="rounded-lg p-1 text-muted-foreground hover:bg-surface hover:text-foreground"
                        title="Copy Item Name"
                      >
                        {copiedField === "item_name" ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>

                  <input
                    type="text"
                    value={formData.amazon_2026?.item_name || ""}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        amazon_2026: {
                          ...formData.amazon_2026,
                          item_name: e.target.value,
                        },
                      })
                    }
                    placeholder="e.g. Example Brand Organic Daily Moisturizer"
                    className={`w-full rounded-xl border border-border bg-surface p-2.5 text-xs font-semibold text-foreground focus:outline-none focus:ring-1 ${
                      itemNameCount > nameLimit
                        ? "border-red-300 focus:border-red-500 focus:ring-red-500"
                        : "border-border focus:border-primary focus:ring-primary"
                    }`}
                  />
                </div>

                {/* Subfield 2: Item Highlights (<= 125 chars) */}
                <div className="space-y-1.5 rounded-xl border border-border bg-surface/50 p-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs font-bold text-foreground">
                        Item Highlights (Comma-separated phrases)
                      </span>
                      <span className="text-[11px] text-muted-foreground block">
                        Key attributes: grade, harvest origin, weight, certifications.
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`font-mono text-xs font-bold px-2 py-0.5 rounded-full ${
                          highlightsCount <= highlightsLimit * 0.9
                            ? "bg-surface text-foreground"
                            : highlightsCount <= highlightsLimit
                            ? "bg-amber-100 text-amber-800"
                            : "bg-red-100 text-red-700 font-extrabold"
                        }`}
                      >
                        {highlightsCount} / {highlightsLimit} chars
                      </span>

                      <button
                        type="button"
                        onClick={() => handleCopy(formData.amazon_2026?.item_highlights || "", "item_highlights")}
                        className="rounded-lg p-1 text-muted-foreground hover:bg-surface hover:text-foreground"
                        title="Copy Item Highlights"
                      >
                        {copiedField === "item_highlights" ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <input
                    type="text"
                    value={formData.amazon_2026?.item_highlights || ""}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        amazon_2026: {
                          ...formData.amazon_2026,
                          item_highlights: e.target.value,
                        },
                      })
                    }
                    placeholder="e.g. First Harvest Uji Tencha, 100% Pure Stone Ground, 100g Airtight Tin (50 Servings)"
                    className={`w-full rounded-xl border border-border bg-surface p-2.5 text-xs text-foreground focus:outline-none focus:ring-1 ${
                      highlightsCount > highlightsLimit
                        ? "border-red-300 focus:border-red-500 focus:ring-red-500"
                        : "border-border focus:border-primary focus:ring-primary"
                    }`}
                  />
                </div>

                {/* Combined Title Preview */}
                <div className="rounded-xl border border-border bg-card p-3.5 text-xs">
                  <div className="flex items-center justify-between text-muted-foreground mb-1">
                    <span className="font-semibold uppercase tracking-wider text-[10px]">
                      Rendered Combined Title Preview
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(getDisplayTitle(formData, "amazon_2026"), "combined_title")}
                      className="text-primary hover:underline inline-flex items-center gap-1 font-semibold text-[11px]"
                    >
                      {copiedField === "combined_title" ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      <span>Copy Combined Title</span>
                    </button>
                  </div>
                  <p className="font-semibold text-foreground leading-snug">
                    {getDisplayTitle(formData, "amazon_2026") || "Enter Item Name & Highlights above to preview."}
                  </p>
                </div>
              </div>
            )}

            {/* TAB 2: Classic (200) */}
            {activeFormatTab === "classic_200" && (
              <div className="space-y-4">
                {/* Amazon rewrite warning notice */}
                {!isNonAmazon && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-xs text-blue-900">
                    <Info className="h-4 w-4 shrink-0 text-blue-600 mt-0.5" />
                    <p className="leading-relaxed">
                      Amazon may rewrite titles over 75 characters in covered categories. Use this version for other channels or categories that allow it.
                    </p>
                  </div>
                )}

                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground font-medium">
                    Order: Brand, Product Type, Key Attributes, Color, Size or Pack Count, Model Number.
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleGenerate("classic_200")}
                      disabled={loading}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
                    >
                      <RefreshCw className={`h-3 w-3 ${regeneratingField === "classic_200" ? "animate-spin" : ""}`} />
                      <span>{hasClassic ? "Regenerate Classic" : "Generate this format"}</span>
                    </button>
                    {!hasAmazon2026 && (
                      <button
                        type="button"
                        onClick={() => handleGenerate("amazon_2026")}
                        disabled={loading}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground hover:underline border-l pl-2"
                      >
                        <Sparkles className="h-3 w-3 text-primary" />
                        <span>Generate other format (Amazon 2026)</span>
                      </button>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5 rounded-xl border border-border bg-surface/50 p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-foreground">
                      Long Title
                    </span>

                    <div className="flex items-center gap-2">
                      <span
                        className={`font-mono text-xs font-bold px-2 py-0.5 rounded-full ${
                          classicTitleCount <= classicLimit * 0.9
                            ? "bg-surface text-foreground"
                            : classicTitleCount <= classicLimit
                            ? "bg-amber-100 text-amber-800"
                            : "bg-red-100 text-red-700 font-extrabold"
                        }`}
                      >
                        {classicTitleCount} / {classicLimit} chars
                      </span>

                      <button
                        type="button"
                        onClick={() => handleCopy(formData.classic?.long_title || formData.title || "", "classic_title")}
                        className="rounded-lg p-1 text-muted-foreground hover:bg-surface hover:text-foreground"
                        title="Copy Long Title"
                      >
                        {copiedField === "classic_title" ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <textarea
                    rows={3}
                    value={formData.classic?.long_title || formData.title || ""}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        classic: { long_title: e.target.value },
                        title: e.target.value,
                      })
                    }
                    placeholder="e.g. Pure Leaf Example Brand Organic Daily Moisturizer - Natural Hydration Formula Harvest Uji Tencha, 100% Pure Stone Ground, Vegan, 100g Airtight Tin"
                    className={`w-full rounded-xl border border-border bg-surface p-3 text-xs font-semibold text-foreground focus:outline-none focus:ring-1 ${
                      classicTitleCount > classicLimit
                        ? "border-red-300 focus:border-red-500 focus:ring-red-500"
                        : "border-border focus:border-primary focus:ring-primary"
                    }`}
                  />
                  <p className="text-[11px] text-muted-foreground pt-1">
                    No ALL CAPS, no promotional words (sale, free, discount), no repeated words.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* 5 Bullets */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">
                  5 Key Feature Bullets
                </h3>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Each bullet starts with a 2-4 word benefit in CAPS, followed by proof or specs (limit 250 chars each).
                </p>
              </div>
            </div>

            <div className="space-y-4 pt-1">
              {formData.bullets.map((bullet, idx) => {
                const charCount = bullet.length;
                const bulletField = `bullet_${idx + 1}`;

                return (
                  <div key={idx} className="space-y-1.5 rounded-xl border border-border bg-surface/40 p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-foreground">
                        Bullet {idx + 1}
                      </span>

                      <div className="flex items-center gap-2">
                        {/* Bullet Live Counter */}
                        <span
                          className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded-full ${
                            charCount <= 220
                              ? "bg-surface text-foreground"
                              : charCount <= 250
                              ? "bg-amber-100 text-amber-800"
                              : "bg-red-100 text-red-700 font-extrabold"
                          }`}
                        >
                          {charCount} / 250 chars
                        </span>

                        <button
                          type="button"
                          onClick={() => handleCopy(bullet, bulletField)}
                          className="rounded-lg p-1 text-muted-foreground hover:bg-surface hover:text-foreground"
                          title={`Copy Bullet ${idx + 1}`}
                        >
                          {copiedField === bulletField ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleGenerate(bulletField)}
                          disabled={loading}
                          className="rounded-lg p-1 text-muted-foreground hover:bg-surface hover:text-foreground hover:text-primary"
                          title={`Regenerate Bullet ${idx + 1}`}
                        >
                          <RefreshCw className={`h-3.5 w-3.5 ${regeneratingField === bulletField ? "animate-spin text-primary" : ""}`} />
                        </button>
                      </div>
                    </div>

                    <textarea
                      rows={2}
                      value={bullet}
                      onChange={(e) => {
                        const updated = [...formData.bullets];
                        updated[idx] = e.target.value;
                        setFormData({ ...formData, bullets: updated });
                      }}
                      placeholder={`BENEFIT IN CAPS: Feature and customer proof point ${idx + 1}...`}
                      className={`w-full rounded-xl border border-border bg-surface p-2.5 text-xs text-foreground focus:outline-none focus:ring-1 ${
                        charCount > 250
                          ? "border-red-300 focus:border-red-500 focus:ring-red-500"
                          : "border-border focus:border-primary focus:ring-primary"
                      }`}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Description */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <label className="text-xs font-bold text-foreground uppercase tracking-wider">
                  Product Description
                </label>
                <p className="text-[11px] text-muted-foreground mt-0.5">
                  Short, scannable, narrative plain text.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded-full bg-surface text-muted-foreground">
                  {formData.description.length} chars
                </span>

                <button
                  type="button"
                  onClick={() => handleCopy(formData.description, "description")}
                  className="rounded-lg p-1.5 text-muted-foreground hover:bg-surface hover:text-foreground"
                  title="Copy Description"
                >
                  {copiedField === "description" ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => handleGenerate("description")}
                  disabled={loading}
                  className="rounded-lg p-1.5 text-muted-foreground hover:bg-surface hover:text-primary"
                  title="Regenerate Description"
                >
                  <RefreshCw className={`h-4 w-4 ${regeneratingField === "description" ? "animate-spin text-primary" : ""}`} />
                </button>
              </div>
            </div>

            <textarea
              rows={4}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Product description narrative..."
              className="w-full rounded-xl border border-border bg-surface p-3 text-xs text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          {/* Backend Search Terms */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Key className="h-4 w-4 text-amber-500" />
                <label className="text-xs font-bold text-foreground uppercase tracking-wider">
                  Backend Search Terms
                </label>
                <span className="text-[11px] text-muted-foreground">
                  (Amazon limit: strictly 249 bytes, space-separated, no brand or punctuation)
                </span>
              </div>

              <div className="flex items-center gap-2">
                {/* Live Byte Counter */}
                <span
                  className={`font-mono text-xs font-bold px-2.5 py-0.5 rounded-full ${
                    searchTermsByteCount <= 220
                      ? "bg-surface text-foreground"
                      : searchTermsByteCount <= 249
                      ? "bg-amber-100 text-amber-800"
                      : "bg-red-100 text-red-700 font-extrabold"
                  }`}
                >
                  {searchTermsByteCount} / 249 bytes
                </span>

                <button
                  type="button"
                  onClick={() => handleCopy(formData.backend_search_terms, "backend_search_terms")}
                  className="rounded-lg p-1.5 text-muted-foreground hover:bg-surface hover:text-foreground"
                  title="Copy Search Terms"
                >
                  {copiedField === "backend_search_terms" ? (
                    <Check className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <Copy className="h-4 w-4" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => handleGenerate("backend_search_terms")}
                  disabled={loading}
                  className="rounded-lg p-1.5 text-muted-foreground hover:bg-surface hover:text-primary"
                  title="Regenerate Search Terms"
                >
                  <RefreshCw
                    className={`h-4 w-4 ${
                      regeneratingField === "backend_search_terms" ? "animate-spin text-primary" : ""
                    }`}
                  />
                </button>
              </div>
            </div>

            <input
              type="text"
              value={formData.backend_search_terms}
              onChange={(e) => setFormData({ ...formData, backend_search_terms: e.target.value })}
              placeholder="organic daily moisturizer skin hydration antioxidant..."
              className={`w-full rounded-xl border border-border bg-surface p-3 font-mono text-xs text-foreground focus:outline-none focus:ring-1 ${
                searchTermsByteCount > 249
                  ? "border-red-300 focus:border-red-500 focus:ring-red-500"
                  : "border-border focus:border-primary focus:ring-primary"
              }`}
            />
          </div>
        </div>
      )}

      {/* Version History Modal */}
      {showHistoryModal && copyResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-2xl rounded-2xl bg-card border border-border p-6 shadow-2xl max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <History className="h-5 w-5 text-muted-foreground" />
                <h3 className="text-base font-bold text-foreground">Copy Version History</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="rounded-lg p-1 text-muted-foreground hover:bg-surface hover:text-foreground"
              >
                ✕
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-3">
              {copyResult.versions?.map((v, i) => (
                <div
                  key={v.id || i}
                  className="flex items-center justify-between rounded-xl border border-border p-4 hover:border-border/80 transition-colors bg-surface/50"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-foreground">
                        {v.note || `Version ${copyResult.versions.length - i}`}
                      </span>
                      {v.format && (
                        <span className="rounded-full bg-blue-50 text-blue-700 px-2 py-0.5 text-[10px] font-semibold border border-blue-200">
                          {v.format === "amazon_2026" ? "Amazon 2026" : "Classic 200"}
                        </span>
                      )}
                      <span className="rounded-full bg-surface px-2 py-0.5 text-[10px] text-foreground border border-border">
                        {new Date(v.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground line-clamp-1 max-w-md">
                      "{v.copy.title || v.copy.classic?.long_title || v.copy.amazon_2026?.item_name}"
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRevertVersion(v)}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-semibold text-foreground hover:bg-surface shadow-xs transition-colors"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Revert
                  </button>
                </div>
              ))}
            </div>

            <div className="border-t border-border pt-3 flex justify-end">
              <button
                type="button"
                onClick={() => setShowHistoryModal(false)}
                className="rounded-full px-5 py-2 text-xs font-semibold text-muted-foreground hover:bg-surface hover:text-foreground"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
