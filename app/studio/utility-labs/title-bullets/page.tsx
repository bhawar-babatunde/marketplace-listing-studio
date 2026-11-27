"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Type,
  ChevronRight,
  Sparkles,
  RefreshCw,
  Copy,
  Check,
  Package,
  Loader2,
  ShieldAlert,
  ShieldCheck,
  Key,
  Info,
  Layers,
  ArrowRightLeft,
} from "lucide-react";
import { useAppShell } from "@/components/layout/app-shell-context";
import {
  ListingCopy,
  countBytes,
  checkClaimsInCopy,
  TitleSettingsConfig,
  ClaimsCheckResult,
} from "@/server/services/copy-types";

export default function TitleAndBulletsLabPage() {
  const { activeBrandId } = useAppShell();
  const [fullBrand, setFullBrand] = useState<any>(null);
  const [products, setProducts] = useState<any[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string>("");
  const [customTitle, setCustomTitle] = useState("");
  const [marketplace, setMarketplace] = useState("IN");

  const [loading, setLoading] = useState(false);
  const [regeneratingField, setRegeneratingField] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState<string | null>(null);

  const [activeFormatTab, setActiveFormatTab] = useState<"amazon_2026" | "classic_200">("amazon_2026");
  const [copyData, setCopyData] = useState<ListingCopy | null>(null);

  // Limits
  const [limits, setLimits] = useState<TitleSettingsConfig>({
    classicTitleLimit: 200,
    amazon2026ItemNameLimit: 75,
    amazon2026HighlightsLimit: 125,
    defaultTitleFormat: "amazon_2026",
  });

  // Load settings on mount
  useEffect(() => {
    fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        if (data.settings) {
          setLimits({
            classicTitleLimit: Number(data.settings.classicTitleLimit) || 200,
            amazon2026ItemNameLimit: Number(data.settings.amazon2026ItemNameLimit) || 75,
            amazon2026HighlightsLimit: Number(data.settings.amazon2026HighlightsLimit) || 125,
            defaultTitleFormat: data.settings.defaultTitleFormat || "amazon_2026",
          });
          if (data.settings.defaultTitleFormat) {
            setActiveFormatTab(data.settings.defaultTitleFormat);
          }
        }
      })
      .catch(() => {});
  }, []);

  // Load brand details when brandId changes
  useEffect(() => {
    if (!activeBrandId) {
      setFullBrand(null);
      return;
    }
    fetch(`/api/brands/${activeBrandId}`)
      .then((res) => res.json())
      .then((data) => {
        if (data.brand) setFullBrand(data.brand);
      })
      .catch(() => {});
  }, [activeBrandId]);

  useEffect(() => {
    const loadProducts = async () => {
      try {
        const url = activeBrandId
          ? `/api/products?brandId=${activeBrandId}`
          : "/api/products";
        const res = await fetch(url);
        if (res.ok) {
          const data = await res.json();
          setProducts(data);
          if (data.length > 0) {
            setSelectedProductId(data[0].id);
          }
        }
      } catch {
        // ignore
      }
    };
    loadProducts();
  }, [activeBrandId]);

  const handleGenerate = async (fieldToRegenerate: string = "all") => {
    if (!selectedProductId && !customTitle.trim()) {
      alert("Please select a product or enter a title.");
      return;
    }

    setLoading(true);
    setRegeneratingField(fieldToRegenerate);

    try {
      const res = await fetch("/api/utility-labs/title-bullets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: selectedProductId || undefined,
          title: customTitle.trim() || undefined,
          marketplace,
          fieldToRegenerate,
          currentCopy: copyData,
        }),
      });

      if (res.ok) {
        const data = await res.json();
        const incoming = data.copyResult.current;
        setCopyData(incoming);
        if (fieldToRegenerate === "amazon_2026") {
          setActiveFormatTab("amazon_2026");
        } else if (fieldToRegenerate === "classic_200") {
          setActiveFormatTab("classic_200");
        }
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

  const handleCopy = (text: string, fieldName: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const handleCopyAll = () => {
    if (!copyData) return;
    const currentTitle =
      activeFormatTab === "amazon_2026"
        ? `${copyData.amazon_2026?.item_name || ""}\nHighlights: ${copyData.amazon_2026?.item_highlights || ""}`
        : copyData.classic?.long_title || copyData.title || "";

    const fullText = [
      `TITLE (${activeFormatTab === "amazon_2026" ? "Amazon 2026" : "Classic 200"}):\n${currentTitle}`,
      `\nBULLETS:\n${copyData.bullets.map((b, i) => `${i + 1}. ${b}`).join("\n")}`,
      `\nBACKEND SEARCH TERMS:\n${copyData.backend_search_terms}`,
    ].join("\n");
    navigator.clipboard.writeText(fullText);
    setCopiedField("all");
    setTimeout(() => setCopiedField(null), 2000);
  };

  // Claims check
  let allowedClaims: string[] = [];
  try {
    if (fullBrand?.certificationsJson) allowedClaims = JSON.parse(fullBrand.certificationsJson);
  } catch {}
  let bannedWords: string[] = [];
  try {
    if (fullBrand?.doNotSayJson) bannedWords = JSON.parse(fullBrand.doNotSayJson);
  } catch {}

  const claimsReport: ClaimsCheckResult = copyData
    ? checkClaimsInCopy(copyData, allowedClaims, bannedWords)
    : { hasIssues: false, issues: [], allowedClaimsMatched: [] };

  const bannedIssues = claimsReport.issues.filter((i) => i.type === "banned_word");

  const hasAmazon2026 = Boolean(
    copyData?.amazon_2026?.item_name || copyData?.amazon_2026?.item_highlights
  );
  const hasClassic = Boolean(copyData?.classic?.long_title || copyData?.title);

  // Live counts
  const itemNameCount = (copyData?.amazon_2026?.item_name || "").length;
  const highlightsCount = (copyData?.amazon_2026?.item_highlights || "").length;
  const classicTitleCount = (copyData?.classic?.long_title || copyData?.title || "").length;
  const searchTermsByteCount = countBytes(copyData?.backend_search_terms || "");

  return (
    <div className="min-h-screen bg-background p-8">
      <div className="mx-auto max-w-4xl py-4 space-y-8">
        {/* Breadcrumb */}
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Link href="/studio/utility-labs" className="hover:text-foreground transition-colors">
            Utility Labs
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="font-semibold text-foreground">Title & Bullets</span>
        </div>

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary-light text-primary border border-primary/20 shadow-xs">
              <Type className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                Title & Bullets Generator
              </h1>
              <p className="mt-1 text-xs text-muted-foreground max-w-xl">
                Generate high-converting Amazon titles with dual format support (Amazon 2026 75+125 and Classic 200), 5 benefit-led bullets, and 249-byte backend keywords.
              </p>
            </div>
          </div>
        </div>

        {/* Product Selection / Input Card */}
        <div className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-foreground uppercase tracking-wider mb-1.5">
                Select Product from Catalog
              </label>
              {products.length > 0 ? (
                <select
                  value={selectedProductId}
                  onChange={(e) => {
                    setSelectedProductId(e.target.value);
                    setCustomTitle("");
                  }}
                  className="w-full rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-semibold text-foreground shadow-sm focus:border-primary focus:outline-none"
                >
                  <option value="">-- Or enter custom title below --</option>
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} ({p.asin || p.marketplace})
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => {
                    setCustomTitle(e.target.value);
                    setSelectedProductId("");
                  }}
                  placeholder="Enter product title or keywords..."
                  className="w-full rounded-xl border border-border px-3.5 py-2 text-xs text-foreground focus:border-primary focus:outline-none"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-foreground uppercase tracking-wider mb-1.5">
                Marketplace
              </label>
              <select
                value={marketplace}
                onChange={(e) => setMarketplace(e.target.value)}
                className="w-full rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-semibold text-foreground shadow-sm focus:border-primary focus:outline-none"
              >
                <option value="IN">India (IN)</option>
                <option value="US">United States (US)</option>
                <option value="UK">United Kingdom (UK)</option>
                <option value="DE">Germany (DE)</option>
                <option value="CA">Canada (CA)</option>
              </select>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-border">
            <span className="text-[11px] text-muted-foreground">
              Generates both Amazon 2026 (75+125) and Classic (200) title variants side-by-side.
            </span>

            <button
              type="button"
              onClick={() => handleGenerate("all")}
              disabled={loading || (!selectedProductId && !customTitle.trim())}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-primary/90 disabled:opacity-50 transition-colors"
            >
              {loading && regeneratingField === "all" ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Generating...
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  Generate Title & Bullets
                </>
              )}
            </button>
          </div>
        </div>

        {/* Results Area */}
        {copyData && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              {/* Format Switcher Tabs */}
              <div className="inline-flex rounded-xl bg-surface p-1">
                <button
                  type="button"
                  onClick={() => setActiveFormatTab("amazon_2026")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                    activeFormatTab === "amazon_2026"
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Layers className="h-3.5 w-3.5 text-primary" />
                  Amazon 2026 ({limits.amazon2026ItemNameLimit} + {limits.amazon2026HighlightsLimit})
                  {hasAmazon2026 && (
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 ml-0.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setActiveFormatTab("classic_200")}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all ${
                    activeFormatTab === "classic_200"
                      ? "bg-card text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Type className="h-3.5 w-3.5 text-amber-500" />
                  Classic ({limits.classicTitleLimit})
                  {hasClassic && (
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 ml-0.5" />
                  )}
                </button>
              </div>

              <div className="flex items-center gap-2">
                {/* Generate other format button */}
                {activeFormatTab === "amazon_2026" && !hasClassic && (
                  <button
                    type="button"
                    onClick={() => handleGenerate("classic_200")}
                    disabled={loading}
                    className="inline-flex items-center gap-1.5 rounded-full border border-primary bg-card px-3.5 py-1.5 text-xs font-semibold text-primary hover:bg-orange-50 shadow-sm transition-colors"
                  >
                    <ArrowRightLeft className="h-3.5 w-3.5" />
                    Generate Classic ({limits.classicTitleLimit})
                  </button>
                )}

                {activeFormatTab === "classic_200" && !hasAmazon2026 && (
                  <button
                    type="button"
                    onClick={() => handleGenerate("amazon_2026")}
                    disabled={loading}
                    className="inline-flex items-center gap-1.5 rounded-full border border-primary bg-card px-3.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary/10 shadow-sm transition-colors"
                  >
                    <ArrowRightLeft className="h-3.5 w-3.5" />
                    Generate Amazon 2026
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleCopyAll}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-1.5 text-xs font-semibold text-foreground hover:bg-surface shadow-sm transition-colors"
                >
                  {copiedField === "all" ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      Copied All!
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5 text-muted-foreground" />
                      Copy All
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Claims Checker Banner */}
            {(bannedIssues.length > 0 || claimsReport.allowedClaimsMatched.length > 0) && (
              <div
                className={`rounded-2xl border p-4 text-xs ${
                  bannedIssues.length > 0
                    ? "border-red-200 bg-red-50 text-red-800"
                    : "border-emerald-200 bg-emerald-50 text-emerald-800"
                }`}
              >
                <div className="flex items-center gap-2 font-bold">
                  {bannedIssues.length > 0 ? (
                    <>
                      <ShieldAlert className="h-4 w-4 text-red-600" />
                      Brand Policy Flagged ({bannedIssues.length} banned terms found)
                    </>
                  ) : (
                    <>
                      <ShieldCheck className="h-4 w-4 text-emerald-600" />
                      Brand Claims Verified ({claimsReport.allowedClaimsMatched.length} approved claims matched)
                    </>
                  )}
                </div>
                {bannedIssues.length > 0 && (
                  <p className="mt-1">
                    Found forbidden words: <span className="font-semibold">{bannedIssues.map((i) => i.text).join(", ")}</span>. Please revise flagged sections.
                  </p>
                )}
              </div>
            )}

            {/* Title Section (Amazon 2026 vs Classic) */}
            {activeFormatTab === "amazon_2026" ? (
              <div className="rounded-2xl border border-primary/20 bg-card p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-foreground uppercase tracking-wider">
                      Amazon 2026 Format
                    </span>
                    <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-semibold text-primary border border-primary/30">
                      Item Name + Highlights
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleGenerate("amazon_2026")}
                      disabled={loading}
                      className="rounded-lg p-1.5 text-muted-foreground hover:bg-surface hover:text-primary"
                      title="Regenerate Amazon 2026 format"
                    >
                      <RefreshCw
                        className={`h-4 w-4 ${
                          regeneratingField === "amazon_2026" ? "animate-spin text-primary" : ""
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {/* Item Name */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-foreground">
                      Item Name (core product identification)
                    </label>
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-mono text-xs font-bold px-2 py-0.5 rounded-full ${
                          itemNameCount <= limits.amazon2026ItemNameLimit
                            ? "bg-surface text-foreground"
                            : "bg-red-100 text-red-700 font-extrabold"
                        }`}
                      >
                        {itemNameCount} / {limits.amazon2026ItemNameLimit} chars
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(copyData.amazon_2026?.item_name || "", "item_name")}
                        className="rounded-lg p-1 text-muted-foreground hover:bg-surface hover:text-foreground"
                      >
                        {copiedField === "item_name" ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>
                  <input
                    type="text"
                    value={copyData.amazon_2026?.item_name || ""}
                    onChange={(e) => {
                      const updated = {
                        ...copyData,
                        amazon_2026: {
                          item_name: e.target.value,
                          item_highlights: copyData.amazon_2026?.item_highlights || "",
                        },
                      };
                      setCopyData(updated);
                    }}
                    className="w-full rounded-xl border border-border p-2.5 text-xs font-semibold text-foreground focus:border-primary focus:outline-none"
                  />
                </div>

                {/* Item Highlights */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-semibold text-foreground">
                      Item Highlights (comma-separated key specs)
                    </label>
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-mono text-xs font-bold px-2 py-0.5 rounded-full ${
                          highlightsCount <= limits.amazon2026HighlightsLimit
                            ? "bg-surface text-foreground"
                            : "bg-red-100 text-red-700 font-extrabold"
                        }`}
                      >
                        {highlightsCount} / {limits.amazon2026HighlightsLimit} chars
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(copyData.amazon_2026?.item_highlights || "", "item_highlights")}
                        className="rounded-lg p-1 text-muted-foreground hover:bg-surface hover:text-foreground"
                      >
                        {copiedField === "item_highlights" ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    value={copyData.amazon_2026?.item_highlights || ""}
                    onChange={(e) => {
                      const updated = {
                        ...copyData,
                        amazon_2026: {
                          item_name: copyData.amazon_2026?.item_name || "",
                          item_highlights: e.target.value,
                        },
                      };
                      setCopyData(updated);
                    }}
                    className="w-full rounded-xl border border-border p-2.5 text-xs text-foreground focus:border-primary focus:outline-none"
                  />
                </div>
              </div>
            ) : (
              <div className="rounded-2xl border border-amber-100 bg-card p-6 shadow-sm space-y-4">
                {/* Amazon rewrite notice */}
                <div className="flex items-start gap-2 rounded-xl bg-amber-50/80 p-3 text-xs text-amber-900 border border-amber-200/60">
                  <Info className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" />
                  <p>
                    <strong>Amazon Policy Note:</strong> Amazon may rewrite titles over 75 characters in covered categories. Use this version for other channels or categories that allow it.
                  </p>
                </div>

                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-foreground uppercase tracking-wider">
                    Long Title (Order: Brand, Product Type, Key Attributes, Color, Size/Pack)
                  </span>

                  <div className="flex items-center gap-2">
                    <span
                      className={`font-mono text-xs font-bold px-2.5 py-0.5 rounded-full ${
                        classicTitleCount <= limits.classicTitleLimit * 0.9
                          ? "bg-surface text-foreground"
                          : classicTitleCount <= limits.classicTitleLimit
                          ? "bg-amber-100 text-amber-800"
                          : "bg-red-100 text-red-700 font-extrabold"
                      }`}
                    >
                      {classicTitleCount} / {limits.classicTitleLimit} chars
                    </span>

                    <button
                      type="button"
                      onClick={() => handleCopy(copyData.classic?.long_title || copyData.title || "", "classic_title")}
                      className="rounded-lg p-1.5 text-muted-foreground hover:bg-surface hover:text-foreground"
                      title="Copy Classic Title"
                    >
                      {copiedField === "classic_title" ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleGenerate("classic_200")}
                      disabled={loading}
                      className="rounded-lg p-1.5 text-muted-foreground hover:bg-surface hover:text-primary"
                      title="Regenerate Classic Title"
                    >
                      <RefreshCw
                        className={`h-4 w-4 ${
                          regeneratingField === "classic_200" ? "animate-spin text-primary" : ""
                        }`}
                      />
                    </button>
                  </div>
                </div>

                <textarea
                  rows={2}
                  value={copyData.classic?.long_title || copyData.title || ""}
                  onChange={(e) => {
                    const updated = {
                      ...copyData,
                      classic: { long_title: e.target.value },
                      title: e.target.value,
                    };
                    setCopyData(updated);
                  }}
                  className="w-full rounded-xl border border-border p-3 text-xs font-semibold text-foreground focus:border-primary focus:outline-none"
                />
              </div>
            )}

            {/* 5 Bullets */}
            <div className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-4">
              <span className="text-xs font-bold text-foreground uppercase tracking-wider block">
                5 Benefit Bullets (under 250 chars each)
              </span>

              <div className="space-y-4">
                {copyData.bullets.map((b, idx) => {
                  const charCount = b.length;
                  const bulletKey = `bullet_${idx + 1}`;
                  return (
                    <div key={idx} className="space-y-1.5 rounded-xl border border-border bg-surface/40 p-4">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-muted-foreground">
                          Bullet {idx + 1}
                        </span>

                        <div className="flex items-center gap-2">
                          <span
                            className={`font-mono text-[11px] font-bold px-2 py-0.5 rounded-full ${
                              charCount <= 220
                                ? "bg-surface text-foreground"
                                : charCount <= 250
                                ? "bg-amber-100 text-amber-800"
                                : "bg-red-100 text-red-700"
                            }`}
                          >
                            {charCount} / 250 chars
                          </span>

                          <button
                            type="button"
                            onClick={() => handleCopy(b, bulletKey)}
                            className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
                          >
                            {copiedField === bulletKey ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => handleGenerate(bulletKey)}
                            disabled={loading}
                            className="rounded-lg p-1 text-muted-foreground hover:bg-muted hover:text-primary"
                          >
                            <RefreshCw
                              className={`h-3.5 w-3.5 ${
                                regeneratingField === bulletKey ? "animate-spin text-primary" : ""
                              }`}
                            />
                          </button>
                        </div>
                      </div>

                      <textarea
                        rows={2}
                        value={b}
                        onChange={(e) => {
                          const updated = [...copyData.bullets];
                          updated[idx] = e.target.value;
                          setCopyData({ ...copyData, bullets: updated });
                        }}
                        className="w-full rounded-xl border border-border bg-card p-2.5 text-xs text-foreground focus:border-primary focus:outline-none"
                      />
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Backend Keywords */}
            <div className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Key className="h-4 w-4 text-amber-500" />
                  <span className="text-xs font-bold text-foreground uppercase tracking-wider">
                    Backend Keywords (249 Bytes)
                  </span>
                </div>

                <div className="flex items-center gap-2">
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
                    onClick={() => handleCopy(copyData.backend_search_terms, "keywords")}
                    className="rounded-lg p-1.5 text-muted-foreground hover:bg-surface hover:text-foreground"
                  >
                    {copiedField === "keywords" ? <Check className="h-4 w-4 text-emerald-600" /> : <Copy className="h-4 w-4" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleGenerate("backend_search_terms")}
                    disabled={loading}
                    className="rounded-lg p-1.5 text-muted-foreground hover:bg-surface hover:text-primary"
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
                value={copyData.backend_search_terms}
                onChange={(e) => setCopyData({ ...copyData, backend_search_terms: e.target.value })}
                className="w-full rounded-xl border border-border p-3 font-mono text-xs text-foreground focus:border-primary focus:outline-none"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
