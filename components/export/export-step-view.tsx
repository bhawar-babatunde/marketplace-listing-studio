"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Download,
  FileText,
  FileSpreadsheet,
  Image as ImageIcon,
  FolderArchive,
  Check,
  Copy,
  ExternalLink,
  Loader2,
  FileCode,
  Layers,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface ExportStepViewProps {
  listingId: string;
  product?: {
    id: string;
    title: string;
    asin?: string;
    brand?: string;
    category?: string;
    description?: string;
  } | null;
  brand?: {
    id: string;
    name: string;
  } | null;
}

interface BundleMeta {
  listingId: string;
  asin?: string;
  title: string;
  platform: string;
  marketplace: string;
  imageCount: number;
  aplusCount: number;
  hasCopy: boolean;
  hasStrategy: boolean;
  files: Array<{
    name: string;
    path: string;
    sizeBytes: number;
    type: "image" | "copy" | "pdf" | "json";
  }>;
}

export function ExportStepView({ listingId, product, brand }: ExportStepViewProps) {
  const [meta, setMeta] = useState<BundleMeta | null>(null);
  const [loadingMeta, setLoadingMeta] = useState(true);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Copy data
  const [copyData, setCopyData] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<"overview" | "images" | "aplus" | "copy">("overview");

  useEffect(() => {
    const loadMetadataAndCopy = async () => {
      try {
        setLoadingMeta(true);
        const [metaRes, copyRes] = await Promise.all([
          fetch(`/api/listings/${listingId}/export/zip?meta=true`),
          fetch(`/api/listings/${listingId}/copy`),
        ]);

        if (metaRes.ok) {
          const m = await metaRes.json();
          setMeta(m);
        }

        if (copyRes.ok) {
          const c = await copyRes.json();
          setCopyData(c.current || null);
        }
      } catch (err) {
        console.error("Failed to load export info:", err);
      } finally {
        setLoadingMeta(false);
      }
    };

    if (listingId) {
      loadMetadataAndCopy();
    }
  }, [listingId]);

  const handleDownloadZip = () => {
    setDownloadingZip(true);
    const link = document.createElement("a");
    link.href = `/api/listings/${listingId}/export/zip`;
    link.download = `${product?.asin || "listing"}_bundle.zip`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => setDownloadingZip(false), 2000);
  };

  const copyToClipboard = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const imagesList = meta?.files.filter((f) => f.path.startsWith("images/")) || [];
  const aplusList = meta?.files.filter((f) => f.path.startsWith("aplus/")) || [];

  return (
    <div className="space-y-6">
      {/* Top Banner Card */}
      <div className="bg-card rounded-3xl border border-border p-6 sm:p-8 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary border border-primary/20 text-xs font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Ready for Seller Central Upload</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">
            Export Listing Package
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground max-w-xl leading-relaxed">
            Download your full production ZIP: 7 numbered gallery images (01_main.png through 07_...), formatted copy (txt + json), complete A+ content suite, and a one-page strategy summary.
          </p>
        </div>

        <div className="shrink-0 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
          <button
            onClick={handleDownloadZip}
            disabled={downloadingZip}
            className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl bg-primary hover:bg-primary/90 text-primary-foreground text-sm font-bold shadow-xs transition-colors disabled:opacity-50"
          >
            {downloadingZip ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Building ZIP...</span>
              </>
            ) : (
              <>
                <Download className="w-4 h-4" />
                <span>Download Complete ZIP</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-border pb-2">
        {[
          { id: "overview", label: "Bundle Contents", count: meta?.files.length },
          { id: "images", label: "Gallery Images", count: imagesList.length || 7 },
          { id: "aplus", label: "A+ Content", count: aplusList.length || 5 },
          { id: "copy", label: "Instant Copy Clipboard" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={cn(
              "px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5",
              activeTab === tab.id
                ? "bg-primary text-primary-foreground shadow-xs"
                : "text-muted-foreground hover:bg-muted hover:text-foreground"
            )}
          >
            <span>{tab.label}</span>
            {tab.count !== undefined && (
              <span
                className={cn(
                  "px-1.5 py-0.2 rounded-full text-[10px]",
                  activeTab === tab.id ? "bg-primary-foreground/20 text-primary-foreground" : "bg-surface text-muted-foreground"
                )}
              >
                {tab.count}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* Tab 1: Overview / File Tree */}
      {activeTab === "overview" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Card 1: Images */}
            <div className="bg-card rounded-2xl border border-border p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-xl bg-blue-500/10 text-blue-500 flex items-center justify-center">
                  <ImageIcon className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold text-foreground">7 Files</span>
              </div>
              <div>
                <h4 className="text-sm font-bold text-foreground">images/</h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  01_main.png through 07_... at 2000x2000 px.
                </p>
              </div>
              <button
                onClick={() => setActiveTab("images")}
                className="text-xs font-semibold text-primary hover:underline block pt-1"
              >
                View 7 images →
              </button>
            </div>

            {/* Card 2: Copy */}
            <div className="bg-card rounded-2xl border border-border p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-xl bg-purple-500/10 text-purple-500 flex items-center justify-center">
                  <FileText className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold text-foreground">2 Files</span>
              </div>
              <div>
                <h4 className="text-sm font-bold text-foreground">listing_copy</h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  listing_copy.txt and listing_copy.json.
                </p>
              </div>
              <button
                onClick={() => setActiveTab("copy")}
                className="text-xs font-semibold text-primary hover:underline block pt-1"
              >
                Inspect copy →
              </button>
            </div>

            {/* Card 3: A+ Content */}
            <div className="bg-card rounded-2xl border border-border p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold text-foreground">7 Files</span>
              </div>
              <div>
                <h4 className="text-sm font-bold text-foreground">aplus/</h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  5 banner images, aplus_copy.txt and .json.
                </p>
              </div>
              <button
                onClick={() => setActiveTab("aplus")}
                className="text-xs font-semibold text-primary hover:underline block pt-1"
              >
                View A+ suite →
              </button>
            </div>

            {/* Card 4: Strategy */}
            <div className="bg-card rounded-2xl border border-border p-5 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <span className="text-xs font-bold text-foreground">2 Files</span>
              </div>
              <div>
                <h4 className="text-sm font-bold text-foreground">Strategy Summary</h4>
                <p className="text-xs text-muted-foreground mt-0.5">
                  strategy_summary.pdf (1-page) & .txt.
                </p>
              </div>
              <span className="text-xs font-semibold text-muted-foreground block pt-1">
                Included in ZIP root
              </span>
            </div>
          </div>

          {/* Complete File Tree Table */}
          <div className="bg-card rounded-3xl border border-border p-6 shadow-xs space-y-4">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-2">
              <FolderArchive className="w-4 h-4 text-primary" />
              <span>ZIP Bundle File Structure</span>
            </h3>

            {loadingMeta ? (
              <div className="flex h-32 items-center justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-primary" />
              </div>
            ) : (
              <div className="divide-y divide-border border border-border rounded-2xl overflow-hidden bg-surface">
                {meta?.files.map((file, idx) => {
                  let Icon = FileText;
                  if (file.type === "image") Icon = ImageIcon;
                  if (file.type === "pdf") Icon = ShieldCheck;
                  if (file.type === "json") Icon = FileCode;

                  return (
                    <div
                      key={idx}
                      className="px-4 py-2.5 flex items-center justify-between text-xs hover:bg-card transition-colors"
                    >
                      <div className="flex items-center gap-2.5 font-mono">
                        <Icon className="w-3.5 h-3.5 text-muted-foreground" />
                        <span className="text-foreground">{file.path}</span>
                      </div>
                      <span className="text-muted-foreground text-[11px] font-mono">
                        {formatBytes(file.sizeBytes)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Gallery Images */}
      {activeTab === "images" && (
        <div className="space-y-4">
          <div className="bg-card rounded-3xl border border-border p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-foreground">
                  7 Numbered Amazon Gallery Images
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Exported as 01_main.png through 07_... inside the images/ directory.
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-primary/10 text-primary">
                2000 × 2000 px (Square 1:1)
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-3">
              {[
                { slot: 1, name: "01_main.png", role: "Main Hero (85% Fill)" },
                { slot: 2, name: "02_infographic_benefit.png", role: "Key Benefit" },
                { slot: 3, name: "03_social_proof.png", role: "Social Proof" },
                { slot: 4, name: "04_feature_callout.png", role: "Features" },
                { slot: 5, name: "05_lifestyle_context.png", role: "Lifestyle" },
                { slot: 6, name: "06_comparison_chart.png", role: "Comparison" },
                { slot: 7, name: "07_packaging_guarantee.png", role: "Packaging" },
              ].map((item) => (
                <div
                  key={item.slot}
                  className="bg-surface rounded-2xl border border-border p-2.5 space-y-2 flex flex-col justify-between"
                >
                  <div className="image-review-backdrop bg-neutral-backdrop rounded-xl border border-neutral-backdrop-border aspect-square flex items-center justify-center overflow-hidden p-2">
                    <ImageIcon className="w-8 h-8 text-muted-foreground/40" />
                  </div>
                  <div className="space-y-0.5 text-center">
                    <span className="text-[11px] font-bold text-foreground block truncate">
                      {item.name}
                    </span>
                    <span className="text-[10px] text-muted-foreground block truncate">
                      {item.role}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: A+ Content Suite */}
      {activeTab === "aplus" && (
        <div className="space-y-4">
          <div className="bg-card rounded-3xl border border-border p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-foreground">
                  A+ Content Suite (5 Modular Banners)
                </h3>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Packaged into the aplus/ folder with banner graphics, aplus_copy.txt, and aplus_copy.json.
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-primary/10 text-primary">
                1464 × 600 px Standard/Premium
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[1, 2, 3, 4, 5].map((pos) => (
                <div
                  key={pos}
                  className="bg-surface rounded-2xl border border-border p-4 space-y-3"
                >
                  <div className="flex items-center justify-between text-xs font-bold text-foreground">
                    <span>Module 0{pos}</span>
                    <span className="font-mono text-[11px] text-muted-foreground">
                      module_0{pos}.png
                    </span>
                  </div>
                  <div className="image-review-backdrop bg-neutral-backdrop rounded-xl border border-neutral-backdrop-border h-28 flex items-center justify-center">
                    <FileSpreadsheet className="w-8 h-8 text-muted-foreground/40" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Tab 4: Instant Copy Clipboard */}
      {activeTab === "copy" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Title Card */}
            <div className="bg-card rounded-3xl border border-border p-6 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-foreground">Combined Title (Amazon 2026)</h4>
                <button
                  onClick={() =>
                    copyToClipboard(
                      `${copyData?.amazon_2026?.item_name || ""} | ${copyData?.amazon_2026?.item_highlights || ""}`,
                      "title"
                    )
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                >
                  {copiedKey === "title" ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                      <span className="text-emerald-500">Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Title</span>
                    </>
                  )}
                </button>
              </div>
              <p className="text-xs text-foreground bg-surface p-3 rounded-xl border border-border leading-relaxed font-mono">
                {copyData?.amazon_2026?.item_name || product?.title || "Title not generated yet"}
                {copyData?.amazon_2026?.item_highlights && ` | ${copyData.amazon_2026.item_highlights}`}
              </p>
            </div>

            {/* Backend Keywords */}
            <div className="bg-card rounded-3xl border border-border p-6 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <h4 className="text-sm font-bold text-foreground">Backend Search Terms</h4>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-primary/10 text-primary">
                    &le; 249 Bytes
                  </span>
                </div>
                <button
                  onClick={() =>
                    copyToClipboard(copyData?.backend_search_terms || "", "keywords")
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                >
                  {copiedKey === "keywords" ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                      <span className="text-emerald-500">Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Keywords</span>
                    </>
                  )}
                </button>
              </div>
              <p className="text-xs text-foreground bg-surface p-3 rounded-xl border border-border leading-relaxed font-mono">
                {copyData?.backend_search_terms || "No backend keywords generated yet"}
              </p>
            </div>

            {/* 5 Bullet Points */}
            <div className="bg-card rounded-3xl border border-border p-6 shadow-xs space-y-3 md:col-span-2">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-foreground">5 Key Bullet Points</h4>
                <button
                  onClick={() =>
                    copyToClipboard(
                      (copyData?.bullets || []).map((b: string, i: number) => `${i + 1}. ${b}`).join("\n\n"),
                      "bullets"
                    )
                  }
                  className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                >
                  {copiedKey === "bullets" ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                      <span className="text-emerald-500">Copied All Bullets!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy All Bullets</span>
                    </>
                  )}
                </button>
              </div>

              <div className="space-y-2">
                {(copyData?.bullets || []).map((bullet: string, idx: number) => (
                  <div
                    key={idx}
                    className="p-3 rounded-xl bg-surface border border-border flex items-start gap-2.5 text-xs leading-relaxed"
                  >
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-primary font-bold shrink-0 text-[10px]">
                      {idx + 1}
                    </span>
                    <span className="text-foreground">{bullet}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
