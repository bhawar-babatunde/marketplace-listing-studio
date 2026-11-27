"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Sparkles,
  Download,
  Layers,
  Copy,
  Check,
  RefreshCw,
  Eye,
  Smartphone,
  Monitor,
  AlertCircle,
  FileText,
  Sliders,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  ChevronRight,
  ExternalLink,
  Loader2,
  Image as ImageIcon,
  Edit3,
  HelpCircle,
} from "lucide-react";
import { FileDropzone } from "@/components/ui/file-dropzone";
import {
  AplusLayoutType,
  DEFAULT_APLUS_SIZES,
  AplusModuleData,
  countWords,
} from "@/types/aplus";
import { cn } from "@/lib/utils";

interface AplusModuleState {
  id: string;
  position: number;
  moduleType: string;
  copy: AplusModuleData;
  imageAssetId?: string;
  imageAsset?: {
    id: string;
    imagePath?: string;
  };
}

interface AplusStepViewProps {
  listingId: string;
  product: any;
  brand: any;
}

export function AplusStepView({ listingId, product, brand }: AplusStepViewProps) {
  const [modules, setModules] = useState<AplusModuleState[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [layoutType, setLayoutType] = useState<AplusLayoutType>("premium_desktop");
  const [viewMode, setViewMode] = useState<"stacked_preview" | "cards">("stacked_preview");
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile">("desktop");
  const [regeneratingModule, setRegeneratingModule] = useState<number | null>(null);
  const [moduleNotes, setModuleNotes] = useState<Record<number, string>>({});
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [savingModule, setSavingModule] = useState<number | null>(null);
  const [customSizes, setCustomSizes] = useState<Record<number, { width: number; height: number }>>({});
  const [activeTab, setActiveTab] = useState<number>(1);

  // Fetch existing A+ modules
  const loadModules = async () => {
    try {
      setLoading(true);
      const res = await fetch(`/api/listings/${listingId}/aplus`);
      if (res.ok) {
        const data = await res.json();
        setModules(data.modules || []);
      }
    } catch (err) {
      console.error("Failed to load A+ modules:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (listingId) {
      loadModules();
    }
  }, [listingId]);

  // Generate All 5 Modules
  const handleGenerateAll = async () => {
    try {
      setGenerating(true);
      const res = await fetch(`/api/listings/${listingId}/aplus/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          layoutType,
          generateImages: true,
        }),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Generation failed");
      }

      await loadModules();
    } catch (err: any) {
      alert("Error generating A+ content: " + err.message);
    } finally {
      setGenerating(false);
    }
  };

  // Regenerate Image for single module
  const handleRegenerateImage = async (position: number) => {
    const mod = modules.find((m) => m.position === position);
    if (!mod) return;

    try {
      setRegeneratingModule(position);
      const currentSize = customSizes[position] || DEFAULT_APLUS_SIZES[layoutType][position];

      const res = await fetch(`/api/listings/${listingId}/aplus/modules/${position}/image`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imageBrief: mod.copy?.image_brief,
          layoutType,
          customWidth: currentSize?.width,
          customHeight: currentSize?.height,
          userNote: moduleNotes[position],
        }),
      });

      if (!res.ok) throw new Error("Image regeneration failed");
      await loadModules();
      setModuleNotes((prev) => ({ ...prev, [position]: "" }));
    } catch (err: any) {
      alert("Failed to regenerate image: " + err.message);
    } finally {
      setRegeneratingModule(null);
    }
  };

  // Upload manual image replacement
  const handleUploadModuleImage = async (position: number, files: File[]) => {
    if (files.length === 0) return;
    try {
      setRegeneratingModule(position);
      const formData = new FormData();
      formData.append("file", files[0]);

      const uploadRes = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      if (!uploadRes.ok) throw new Error("Image upload failed");
      const uploadData = await uploadRes.json();

      // Create asset & link
      const mod = modules.find((m) => m.position === position);
      const res = await fetch(`/api/listings/${listingId}/aplus/modules/${position}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          copy: mod?.copy,
        }),
      });

      await loadModules();
    } catch (err: any) {
      alert("Error uploading image: " + err.message);
    } finally {
      setRegeneratingModule(null);
    }
  };

  // Save changes to module copy
  const handleSaveModuleCopy = async (position: number, updatedCopy: AplusModuleData) => {
    try {
      setSavingModule(position);
      const res = await fetch(`/api/listings/${listingId}/aplus/modules/${position}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ copy: updatedCopy }),
      });

      if (!res.ok) throw new Error("Failed to save module");
      setModules((prev) =>
        prev.map((m) => (m.position === position ? { ...m, copy: updatedCopy } : m))
      );
    } catch (err: any) {
      alert("Failed to save: " + err.message);
    } finally {
      setSavingModule(null);
    }
  };

  // Copy text to clipboard
  const handleCopyText = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedField(label);
    setTimeout(() => setCopiedField(null), 2000);
  };

  // Download complete ZIP
  const handleDownloadZip = () => {
    window.location.href = `/api/listings/${listingId}/aplus/export?layoutType=${layoutType}`;
  };

  if (loading) {
    return (
      <div className="flex min-h-[400px] items-center justify-center rounded-2xl border border-border bg-card p-12">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-xs font-semibold text-muted-foreground">Loading Amazon A+ Content Modules...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* --- SELLER CENTRAL SIZE ADVISORY BANNER --- */}
      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/70 p-4 text-xs text-amber-900 shadow-xs">
        <AlertCircle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
        <div className="flex-1">
          <span className="font-bold block">
            Amazon Seller Central Size Notice
          </span>
          <p className="mt-0.5 text-amber-800 leading-relaxed">
            Amazon Seller Central requires exact pixel dimensions depending on your chosen layout template (Basic vs. Premium A++).
            Dimensions below are pre-calibrated to Amazon&apos;s current standard guidelines. <strong>Always verify required pixel dimensions in Seller Central A+ Content Manager before uploading.</strong>
          </p>
        </div>
        <a
          href="https://sellercentral.amazon.com/help/hub/reference/G202134820"
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 inline-flex items-center gap-1 text-[11px] font-bold text-amber-900 hover:underline"
        >
          <span>Seller Central Guide</span>
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>

      {/* --- TOP CONTROL BAR --- */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 rounded-2xl border border-border bg-card p-4 shadow-sm">
        {/* Left: Layout format selector */}
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">
              A+ Layout Type
            </label>
            <div className="flex items-center gap-1 bg-surface p-1 rounded-xl border border-border text-xs">
              <button
                type="button"
                onClick={() => setLayoutType("premium_desktop")}
                className={cn(
                  "px-3 py-1.5 rounded-lg font-semibold transition-all",
                  layoutType === "premium_desktop"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Premium Desktop (1464px)
              </button>
              <button
                type="button"
                onClick={() => setLayoutType("premium_mobile")}
                className={cn(
                  "px-3 py-1.5 rounded-lg font-semibold transition-all",
                  layoutType === "premium_mobile"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Premium Mobile (600px)
              </button>
              <button
                type="button"
                onClick={() => setLayoutType("basic")}
                className={cn(
                  "px-3 py-1.5 rounded-lg font-semibold transition-all",
                  layoutType === "basic"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                Basic Standard (970px)
              </button>
            </div>
          </div>

          <div className="h-8 w-px bg-border hidden md:block" />

          {/* View mode toggle */}
          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">
              View Layout
            </label>
            <div className="flex items-center gap-1 bg-surface p-1 rounded-xl border border-border text-xs">
              <button
                type="button"
                onClick={() => setViewMode("stacked_preview")}
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all",
                  viewMode === "stacked_preview"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Eye className="h-3.5 w-3.5 text-primary" />
                <span>Page Preview</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode("cards")}
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-semibold transition-all",
                  viewMode === "cards"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Edit3 className="h-3.5 w-3.5 text-blue-600" />
                <span>Modules & Copy</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right: Actions (Generate & Export ZIP) */}
        <div className="flex items-center gap-2">
          {modules.length > 0 && (
            <button
              type="button"
              onClick={handleDownloadZip}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-border bg-card text-xs font-semibold text-foreground hover:bg-surface shadow-2xs transition-colors"
              title="Download ZIP package with 5 PNG images and formatted copy.txt"
            >
              <Download className="h-4 w-4 text-muted-foreground" />
              <span>Export ZIP (PNGs + copy.txt)</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleGenerateAll}
            disabled={generating}
            className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-primary hover:bg-primary/90 text-xs font-semibold text-white shadow-xs transition-all disabled:opacity-50"
          >
            {generating ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Generating A+ Content (Prompt 6.8)...</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                <span>{modules.length > 0 ? "Regenerate All 5 Modules" : "Generate 5 A+ Modules"}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* --- EMPTY STATE --- */}
      {modules.length === 0 && !generating && (
        <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center shadow-xs">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-100 text-primary">
            <Layers className="h-7 w-7" />
          </div>
          <h3 className="mt-4 text-base font-bold text-foreground">
            No A+ Content Generated Yet
          </h3>
          <p className="mt-1 max-w-md mx-auto text-xs text-muted-foreground">
            Generate 5 Amazon A+ modules based on prompt 6.8: Hero Banner, Key Benefits Row, Comparison Chart, Lifestyle Story, and Specs/FAQ.
          </p>
          <button
            type="button"
            onClick={handleGenerateAll}
            className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-xs font-semibold text-white shadow-md transition-all"
          >
            <Sparkles className="h-4 w-4" />
            <span>Generate 5 A+ Modules Now</span>
          </button>
        </div>
      )}

      {/* --- VIEW MODE 1: STACKED PAGE PREVIEW --- */}
      {modules.length > 0 && viewMode === "stacked_preview" && (
        <div className="space-y-4">
          {/* Device toggle for stacked preview */}
          <div className="flex items-center justify-between px-2">
            <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
              Amazon A+ Live Page Presentation
            </span>
            <div className="flex items-center gap-1 bg-surface border border-border rounded-xl p-1 text-xs">
              <button
                type="button"
                onClick={() => setPreviewDevice("desktop")}
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-1 rounded-lg font-semibold transition-all",
                  previewDevice === "desktop"
                    ? "bg-primary text-white shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Monitor className="h-3.5 w-3.5" />
                <span>Desktop (1464px)</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewDevice("mobile")}
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-1 rounded-lg font-semibold transition-all",
                  previewDevice === "mobile"
                    ? "bg-primary text-white shadow-2xs"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span>Mobile (390px)</span>
              </button>
            </div>
          </div>

          {/* Stacked Preview Container */}
          <div
            className={cn(
              "mx-auto transition-all duration-300",
              previewDevice === "mobile"
                ? "max-w-[420px] rounded-3xl border-8 border-foreground bg-card shadow-2xl p-2 overflow-hidden"
                : "w-full rounded-2xl border border-border bg-card shadow-sm overflow-hidden"
            )}
          >
            {/* Amazon Header Bar Simulation */}
            <div className="bg-card text-white px-4 py-2.5 text-[11px] font-semibold flex items-center justify-between">
              <span className="tracking-wide">Amazon.com • Product Description / From the Manufacturer</span>
              <span className="text-muted-foreground text-[10px]">A+ Enhanced Content</span>
            </div>

            <div className="divide-y divide-border bg-card">
              {modules.map((mod) => {
                const pos = mod.position;
                const copy = mod.copy;
                const imagePath = mod.imageAsset?.imagePath;
                const sizeConfig = customSizes[pos] || DEFAULT_APLUS_SIZES[layoutType][pos];

                return (
                  <div key={mod.id || pos} className="group relative p-6 transition-all hover:bg-surface/50">
                    {/* Floating Edit Controls on hover */}
                    <div className="absolute top-4 right-4 z-10 flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      {mod.imageAssetId && (
                        <Link
                          href={`/editor?assetId=${mod.imageAssetId}&listingId=${listingId}`}
                          className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-card/95 text-primary border border-orange-200 text-xs font-bold shadow-md hover:bg-orange-50 transition-colors"
                        >
                          <Layers className="h-3.5 w-3.5" />
                          <span>Open in Editor</span>
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setViewMode("cards");
                          setActiveTab(pos);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-card/95 text-foreground border border-border text-xs font-bold shadow-md hover:bg-muted transition-colors"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>Edit Copy</span>
                      </button>
                    </div>

                    {/* MODULE 1: BRAND HERO BANNER */}
                    {mod.moduleType === "brand_hero" && (
                      <div className="space-y-4">
                        <div className="relative rounded-xl overflow-hidden image-review-backdrop bg-neutral-backdrop aspect-[16/7] flex items-center justify-center border border-neutral-backdrop-border">
                          {imagePath ? (
                            <img src={imagePath} alt={copy?.alt_text || "Hero"} className="w-full h-full object-cover" />
                          ) : (
                            <div className="flex flex-col items-center gap-2 text-muted-foreground">
                              <ImageIcon className="h-10 w-10 text-muted-foreground" />
                              <span className="text-xs">Generating Hero Graphic...</span>
                            </div>
                          )}
                        </div>
                        <div className="text-center max-w-2xl mx-auto py-2">
                          <h2 className="text-xl font-extrabold text-foreground tracking-tight">
                            {copy?.headline || "Brand Hero Headline"}
                          </h2>
                          <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
                            {copy?.body || "Discover thoughtful engineering built for reliability and comfort."}
                          </p>
                        </div>
                      </div>
                    )}

                    {/* MODULE 2: KEY BENEFITS ROW */}
                    {mod.moduleType === "key_benefits" && (
                      <div className="space-y-6 py-4">
                        <div className="text-center max-w-xl mx-auto">
                          <h3 className="text-lg font-bold text-foreground">
                            {copy?.headline || "Engineered for Superior Performance"}
                          </h3>
                          <p className="text-xs text-muted-foreground mt-1">
                            {copy?.body}
                          </p>
                        </div>

                        {/* Banner Image */}
                        {imagePath && (
                          <div className="rounded-xl overflow-hidden image-review-backdrop bg-neutral-backdrop aspect-[16/6] border border-neutral-backdrop-border">
                            <img src={imagePath} alt={copy?.alt_text} className="w-full h-full object-cover" />
                          </div>
                        )}

                        {/* 4 Benefit Cards Grid */}
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                          {(copy?.benefits_list || []).map((benefit, bIdx) => (
                            <div
                              key={bIdx}
                              className="rounded-xl border border-border p-4 bg-surface/70 text-center space-y-1.5 shadow-xs"
                            >
                              <div className="mx-auto h-8 w-8 rounded-full bg-orange-100 text-primary flex items-center justify-center font-bold text-xs">
                                0{bIdx + 1}
                              </div>
                              <h4 className="font-bold text-xs text-foreground">
                                {benefit.title}
                              </h4>
                              <p className="text-[11px] text-muted-foreground leading-snug">
                                {benefit.description}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* MODULE 3: COMPARISON CHART */}
                    {mod.moduleType === "comparison_chart" && (
                      <div className="space-y-5 py-4">
                        <div className="text-center max-w-xl mx-auto">
                          <h3 className="text-lg font-bold text-foreground">
                            {copy?.headline || "Why Ours Beats the Alternatives"}
                          </h3>
                          <p className="text-xs text-muted-foreground mt-1">
                            {copy?.body}
                          </p>
                        </div>

                        {/* Comparison Table */}
                        <div className="rounded-xl border border-border overflow-hidden shadow-xs">
                          <table className="w-full text-xs text-left">
                            <thead className="bg-card text-white">
                              <tr>
                                <th className="p-3 font-bold">Key Performance Feature</th>
                                <th className="p-3 font-bold bg-primary text-white text-center w-1/3">
                                  {copy?.comparison_data?.our_name || "Our Product"} (Verified)
                                </th>
                                <th className="p-3 font-bold text-muted-foreground text-center w-1/3">
                                  Standard Generic Models
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-border bg-card">
                              {(copy?.comparison_data?.rows || []).map((row, rIdx) => (
                                <tr key={rIdx} className={rIdx % 2 === 0 ? "bg-card" : "bg-surface/50"}>
                                  <td className="p-3 font-semibold text-foreground">
                                    {row.feature}
                                  </td>
                                  <td className="p-3 text-center font-bold text-success bg-primary/5">
                                    <div className="inline-flex items-center gap-1">
                                      <CheckCircle2 className="h-4 w-4 text-emerald-600 inline shrink-0" />
                                      <span>{String(row.us)}</span>
                                    </div>
                                  </td>
                                  <td className="p-3 text-center text-muted-foreground">
                                    <div className="inline-flex items-center gap-1">
                                      <XCircle className="h-4 w-4 text-muted-foreground inline shrink-0" />
                                      <span>{String(row.generic)}</span>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {/* MODULE 4: LIFESTYLE / USAGE STORY */}
                    {mod.moduleType === "lifestyle_story" && (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center py-4">
                        <div className="rounded-xl overflow-hidden image-review-backdrop bg-neutral-backdrop aspect-[4/3] border border-neutral-backdrop-border shadow-xs">
                          {imagePath ? (
                            <img src={imagePath} alt={copy?.alt_text} className="w-full h-full object-cover" />
                          ) : (
                            <div className="flex items-center justify-center h-full text-muted-foreground text-xs">
                              Lifestyle Photography
                            </div>
                          )}
                        </div>
                        <div className="space-y-3">
                          <span className="text-[10px] font-bold text-primary uppercase tracking-wider bg-primary/10 border border-primary/20 px-2.5 py-0.5 rounded-full">
                            In-Use Experience
                          </span>
                          <h3 className="text-xl font-bold text-foreground leading-tight">
                            {copy?.headline || "Designed for Daily Convenience"}
                          </h3>
                          <p className="text-xs text-muted-foreground leading-relaxed">
                            {copy?.body}
                          </p>
                          <div className="pt-2 flex items-center gap-4 text-[11px] text-muted-foreground">
                            <div className="flex items-center gap-1">
                              <Check className="h-4 w-4 text-emerald-600" />
                              <span>Effortless Handling</span>
                            </div>
                            <div className="flex items-center gap-1">
                              <Check className="h-4 w-4 text-emerald-600" />
                              <span>Precision Output</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* MODULE 5: TECHNICAL SPECS & FAQ */}
                    {mod.moduleType === "faq_specs" && (
                      <div className="space-y-5 py-4">
                        <div className="text-center max-w-xl mx-auto">
                          <h3 className="text-lg font-bold text-foreground">
                            {copy?.headline || "Verified Specifications & Guarantee"}
                          </h3>
                          <p className="text-xs text-muted-foreground mt-1">
                            {copy?.body}
                          </p>
                        </div>

                        {/* Specs Grid */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {(copy?.faq_specs_list || []).map((spec, sIdx) => (
                            <div
                              key={sIdx}
                              className="flex items-center justify-between p-3.5 rounded-xl border border-border bg-surface/60 text-xs"
                            >
                              <span className="font-semibold text-foreground">
                                {spec.question_or_spec}
                              </span>
                              <span className="font-mono font-bold text-foreground text-right">
                                {spec.answer_or_value}
                              </span>
                            </div>
                          ))}
                        </div>

                        {/* Confidence Guarantee Badge */}
                        <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/60 flex items-center gap-3">
                          <ShieldCheck className="h-6 w-6 text-emerald-600 shrink-0" />
                          <div className="text-xs">
                            <span className="font-bold text-emerald-900 block">
                              100% Quality Inspected
                            </span>
                            <span className="text-emerald-700 text-[11px]">
                              Backed by authentic manufacturer support and satisfaction guarantee.
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* --- VIEW MODE 2: MODULE CARDS & EDITOR VIEW --- */}
      {modules.length > 0 && viewMode === "cards" && (
        <div className="space-y-6">
          {/* Module Position Tabs */}
          <div className="flex items-center gap-2 border-b border-border pb-2 overflow-x-auto">
            {modules.map((m) => (
              <button
                key={m.position}
                type="button"
                onClick={() => setActiveTab(m.position)}
                className={cn(
                  "px-4 py-2 rounded-xl text-xs font-bold transition-all shrink-0 flex items-center gap-2",
                  activeTab === m.position
                    ? "bg-primary text-white shadow-xs"
                    : "bg-card text-muted-foreground border border-border hover:bg-surface"
                )}
              >
                <span>Module {m.position}:</span>
                <span className="truncate max-w-[140px] font-medium">
                  {m.copy?.title || m.moduleType}
                </span>
              </button>
            ))}
          </div>

          {/* Active Module Editor Card */}
          {(() => {
            const mod = modules.find((m) => m.position === activeTab);
            if (!mod) return null;

            const pos = mod.position;
            const copy = mod.copy;
            const defaultSize = DEFAULT_APLUS_SIZES[layoutType][pos] || { width: 1464, height: 600, description: "Module Graphic", aspectRatio: "custom" };
            const sizeConfig = { ...defaultSize, ...(customSizes[pos] || {}) };
            const headlineWords = countWords(copy?.headline || "");
            const bodyWords = countWords(copy?.body || "");
            const altLength = (copy?.alt_text || "").length;

            return (
              <div className="rounded-2xl border border-border bg-card p-6 shadow-xs space-y-6">
                {/* Header: Title, Position & Pixel Dimensions */}
                <div className="flex flex-col md:flex-row md:items-center justify-between pb-4 border-b border-border gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-orange-100 text-primary text-[11px] font-bold">
                        Module {pos} of 5
                      </span>
                      <h3 className="text-base font-bold text-foreground">
                        {copy?.title || mod.moduleType}
                      </h3>
                    </div>
                    <p className="text-xs text-muted-foreground mt-0.5">
                      Type: <span className="font-mono text-muted-foreground">{mod.moduleType}</span> • Recommended: {sizeConfig.description}
                    </p>
                  </div>

                  {/* Configurable Dimensions Inputs */}
                  <div className="flex items-center gap-2 bg-surface p-2 rounded-xl border border-border text-xs">
                    <span className="text-muted-foreground font-semibold text-[11px]">Size (px):</span>
                    <input
                      type="number"
                      value={sizeConfig.width}
                      onChange={(e) =>
                        setCustomSizes((prev) => ({
                          ...prev,
                          [pos]: { ...sizeConfig, width: Number(e.target.value) },
                        }))
                      }
                      className="w-16 rounded border border-border px-1.5 py-0.5 font-mono text-center font-bold text-foreground"
                    />
                    <span className="text-muted-foreground">×</span>
                    <input
                      type="number"
                      value={sizeConfig.height}
                      onChange={(e) =>
                        setCustomSizes((prev) => ({
                          ...prev,
                          [pos]: { ...sizeConfig, height: Number(e.target.value) },
                        }))
                      }
                      className="w-16 rounded border border-border px-1.5 py-0.5 font-mono text-center font-bold text-foreground"
                    />
                  </div>
                </div>

                {/* Main 2-Column Area: Left Image & Right Copy */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                  {/* Left Column: Image Asset & Controls */}
                  <div className="lg:col-span-5 space-y-4">
                    <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">
                      Module Visual ({sizeConfig.width} × {sizeConfig.height} px)
                    </span>

                    <div className="relative aspect-[16/9] w-full rounded-2xl image-review-backdrop bg-neutral-backdrop border border-neutral-backdrop-border overflow-hidden flex items-center justify-center p-2">
                      {mod.imageAsset?.imagePath ? (
                        <img
                          src={mod.imageAsset.imagePath}
                          alt={copy?.alt_text || "Module Image"}
                          className="h-full w-full object-contain"
                        />
                      ) : (
                        <div className="flex flex-col items-center gap-2 text-muted-foreground text-center p-4">
                          <ImageIcon className="h-8 w-8 text-muted-foreground" />
                          <span className="text-xs">No image generated yet</span>
                        </div>
                      )}

                      {/* Open in Editor Pill */}
                      {mod.imageAssetId && (
                        <div className="absolute top-3 right-3">
                          <Link
                            href={`/editor?assetId=${mod.imageAssetId}&listingId=${listingId}`}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-bold shadow-md transition-transform hover:scale-105"
                          >
                            <Layers className="h-3.5 w-3.5" />
                            <span>Edit in Editor</span>
                          </Link>
                        </div>
                      )}
                    </div>

                    {/* Regenerate with Note */}
                    <div className="space-y-2 pt-2">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          placeholder="Regenerate with note (e.g. tighter crop, warmer tone...)"
                          value={moduleNotes[pos] || ""}
                          onChange={(e) =>
                            setModuleNotes((prev) => ({ ...prev, [pos]: e.target.value }))
                          }
                          className="flex-1 rounded-xl border border-border bg-surface px-3 py-2 text-xs text-foreground focus:border-primary focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleRegenerateImage(pos)}
                          disabled={regeneratingModule === pos}
                          className="px-3.5 py-2 rounded-xl bg-orange-50 hover:bg-orange-100 text-primary border border-orange-200 text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50"
                        >
                          {regeneratingModule === pos ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <RefreshCw className="h-3.5 w-3.5" />
                          )}
                          <span>Regen</span>
                        </button>
                      </div>

                      {/* Dropzone for manual image upload */}
                      <FileDropzone
                        accept="image/png, image/jpeg, image/webp"
                        maxFiles={1}
                        maxSizeMb={10}
                        onFilesChange={(files) => handleUploadModuleImage(pos, files)}
                        label="Drop custom graphic to replace image"
                        sublabel="PNG / JPEG format supported"
                        className="py-3"
                      />
                    </div>
                  </div>

                  {/* Right Column: Copy Fields (Headline <= 8 words, Body <= 40 words, Alt text) */}
                  <div className="lg:col-span-7 space-y-4">
                    {/* Headline */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-bold text-foreground">
                          Headline (Target: ≤ 8 words)
                        </label>
                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              "font-mono text-xs font-bold",
                              headlineWords > 8 ? "text-red-600" : "text-muted-foreground"
                            )}
                          >
                            {headlineWords} / 8 words
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyText(copy?.headline || "", `headline-${pos}`)}
                            className="text-muted-foreground hover:text-foreground"
                            title="Copy headline"
                          >
                            {copiedField === `headline-${pos}` ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                      <input
                        type="text"
                        value={copy?.headline || ""}
                        onChange={(e) =>
                          setModules((prev) =>
                            prev.map((m) =>
                              m.position === pos
                                ? { ...m, copy: { ...m.copy, headline: e.target.value } }
                                : m
                            )
                          )
                        }
                        className={cn(
                          "w-full rounded-xl border p-2.5 text-xs text-foreground font-bold focus:outline-none",
                          headlineWords > 8 ? "border-red-300 bg-red-50/30" : "border-border focus:border-primary"
                        )}
                      />
                    </div>

                    {/* Body */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-bold text-foreground">
                          Body Copy (Target: ≤ 40 words)
                        </label>
                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              "font-mono text-xs font-bold",
                              bodyWords > 40 ? "text-red-600" : "text-muted-foreground"
                            )}
                          >
                            {bodyWords} / 40 words
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopyText(copy?.body || "", `body-${pos}`)}
                            className="text-muted-foreground hover:text-foreground"
                            title="Copy body"
                          >
                            {copiedField === `body-${pos}` ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                          </button>
                        </div>
                      </div>
                      <textarea
                        rows={3}
                        value={copy?.body || ""}
                        onChange={(e) =>
                          setModules((prev) =>
                            prev.map((m) =>
                              m.position === pos
                                ? { ...m, copy: { ...m.copy, body: e.target.value } }
                                : m
                            )
                          )
                        }
                        className={cn(
                          "w-full rounded-xl border p-2.5 text-xs text-foreground leading-relaxed focus:outline-none resize-none",
                          bodyWords > 40 ? "border-red-300 bg-red-50/30" : "border-border focus:border-primary"
                        )}
                      />
                    </div>

                    {/* Alt Text */}
                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="text-xs font-bold text-foreground">
                          Amazon Image Alt Text (SEO & Accessibility, ≤ 100 chars)
                        </label>
                        <span
                          className={cn(
                            "font-mono text-xs font-bold",
                            altLength > 100 ? "text-red-600" : "text-muted-foreground"
                          )}
                        >
                          {altLength} / 100 chars
                        </span>
                      </div>
                      <input
                        type="text"
                        value={copy?.alt_text || ""}
                        onChange={(e) =>
                          setModules((prev) =>
                            prev.map((m) =>
                              m.position === pos
                                ? { ...m, copy: { ...m.copy, alt_text: e.target.value } }
                                : m
                            )
                          )
                        }
                        className={cn(
                          "w-full rounded-xl border p-2.5 text-xs text-foreground focus:outline-none",
                          altLength > 100 ? "border-red-300 bg-red-50/30" : "border-border focus:border-primary"
                        )}
                      />
                    </div>

                    {/* Image Brief */}
                    <div>
                      <label className="text-xs font-bold text-foreground block mb-1">
                        Art Direction / Image Brief
                      </label>
                      <textarea
                        rows={2}
                        value={copy?.image_brief || ""}
                        onChange={(e) =>
                          setModules((prev) =>
                            prev.map((m) =>
                              m.position === pos
                                ? { ...m, copy: { ...m.copy, image_brief: e.target.value } }
                                : m
                            )
                          )
                        }
                        className="w-full rounded-xl border border-border p-2.5 text-xs text-foreground focus:border-primary focus:outline-none resize-none"
                      />
                    </div>

                    {/* Save Changes Button */}
                    <div className="pt-2 flex justify-end">
                      <button
                        type="button"
                        onClick={() => handleSaveModuleCopy(pos, copy)}
                        disabled={savingModule === pos}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold shadow-xs transition-colors"
                      >
                        {savingModule === pos ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Check className="h-3.5 w-3.5" />
                        )}
                        <span>Save Module {pos} Copy</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}
