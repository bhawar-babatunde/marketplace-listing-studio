"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Sparkles,
  RefreshCw,
  Copy,
  Check,
  Download,
  ExternalLink,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  HelpCircle,
  Eye,
  Type,
  Layers,
  ArrowRight,
  ShieldCheck,
  Maximize2,
  Sliders,
  DollarSign,
  Image as ImageIcon,
} from "lucide-react";
import { FileDropzone } from "@/components/ui/file-dropzone";
import { useJob } from "@/hooks/use-job";
import { VisionQAResult } from "@/server/services/images";

interface ImagesStepViewProps {
  listingId: string;
  product: any;
  brand: any;
  onAssetsUpdated?: () => void;
}

export function ImagesStepView({
  listingId,
  product,
  brand,
  onAssetsUpdated,
}: ImagesStepViewProps) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [textMode, setTextMode] = useState<"textless_for_overlay" | "with_text">("textless_for_overlay");
  const [activeJobId, setActiveJobId] = useState<string | null>(null);

  // Per-slot states
  const [slotVariantPick, setSlotVariantPick] = useState<Record<number, number>>({
    1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0,
  });
  const [slotNotes, setSlotNotes] = useState<Record<number, string>>({});
  const [copiedSlot, setCopiedSlot] = useState<number | null>(null);
  const [regeneratingSlot, setRegeneratingSlot] = useState<number | null>(null);
  const [uploadingSlot, setUploadingSlot] = useState<number | null>(null);
  const [inspectingQA, setInspectingQA] = useState<{ slot: number; qa: VisionQAResult } | null>(null);

  // Poll background job
  const { job } = useJob(activeJobId, 1000);

  const loadData = async () => {
    try {
      const res = await fetch(`/api/listings/${listingId}/images`);
      if (res.ok) {
        const json = await res.json();
        setData(json);
        if (json.textMode) {
          setTextMode(json.textMode);
        }
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (listingId) {
      loadData();
    }
  }, [listingId]);

  // When job completes, reload data
  useEffect(() => {
    if (job?.status === "completed") {
      setActiveJobId(null);
      loadData();
      if (onAssetsUpdated) onAssetsUpdated();
    } else if (job?.status === "failed") {
      setActiveJobId(null);
      alert("Image generation failed: " + (job.error || "Unknown error"));
    }
  }, [job?.status]);

  const handleGenerateAll = async () => {
    try {
      const res = await fetch(`/api/listings/${listingId}/images`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slotsToGenerate: [1, 2, 3, 4, 5, 6, 7],
          textMode,
          userNotes: slotNotes,
        }),
      });
      const resData = await res.json();
      if (res.ok && resData.jobId) {
        setActiveJobId(resData.jobId);
      } else {
        alert(resData.error || "Failed to trigger image generation");
      }
    } catch (err: any) {
      alert("Error: " + err.message);
    }
  };

  const handleRegenerateSlot = async (slot: number) => {
    setRegeneratingSlot(slot);
    try {
      const res = await fetch(`/api/listings/${listingId}/images`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          slotsToGenerate: [slot],
          textMode,
          userNotes: { [slot]: slotNotes[slot] || "" },
        }),
      });
      const resData = await res.json();
      if (res.ok && resData.jobId) {
        setActiveJobId(resData.jobId);
      } else {
        alert(resData.error || "Failed to trigger slot regeneration");
      }
    } catch (err: any) {
      alert("Error: " + err.message);
    } finally {
      setRegeneratingSlot(null);
    }
  };

  const handleSelectVariant = async (slot: number, assetId: string, variantIndex: number) => {
    setSlotVariantPick((prev) => ({ ...prev, [slot]: variantIndex }));
    try {
      await fetch(`/api/listings/${listingId}/images/select-variant`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slot, assetId }),
      });
      await loadData();
      if (onAssetsUpdated) onAssetsUpdated();
    } catch {
      // ignore
    }
  };

  const handleDropzoneUpload = async (slot: number, files: File[]) => {
    if (files.length === 0) return;
    setUploadingSlot(slot);
    try {
      const formData = new FormData();
      formData.append("file", files[0]);
      formData.append("folder", "generated");

      const uploadRes = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const uploadData = await uploadRes.json();

      if (uploadRes.ok && uploadData.url) {
        // Register manual image into asset table with Vision QA & sharp check
        const saveRes = await fetch(`/api/listings/${listingId}/images/upload-manual`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            slot,
            imagePath: uploadData.url,
            prompt: data?.slotPrompts?.[slot] || "Manual upload",
          }),
        });
        if (saveRes.ok) {
          await loadData();
          if (onAssetsUpdated) onAssetsUpdated();
        }
      }
    } catch (err: any) {
      alert("Failed to upload image: " + err.message);
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleCopyPrompt = (slot: number, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedSlot(slot);
    setTimeout(() => setCopiedSlot(null), 2000);
  };

  const handleTextModeToggle = async (mode: "textless_for_overlay" | "with_text") => {
    setTextMode(mode);
    try {
      await fetch(`/api/listings/${listingId}/images`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ textMode: mode, slotsToGenerate: [] }),
      });
    } catch {}
  };

  if (loading) {
    return (
      <div className="flex min-h-[300px] items-center justify-center">
        <div className="flex flex-col items-center gap-2 text-xs font-semibold text-muted-foreground animate-pulse">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
          <span>Loading visual asset pipeline...</span>
        </div>
      </div>
    );
  }

  const slotAssets = data?.slotAssets || {};
  const slotPrompts = data?.slotPrompts || {};
  const strategySlots = data?.strategySlots || [];
  const referencePhotos = data?.referencePhotos || [];
  const primaryRefPhoto = referencePhotos[0] || null;

  // Progress stats
  const completedSlotsCount = [1, 2, 3, 4, 5, 6, 7].filter(
    (s) => slotAssets[s] && slotAssets[s].length > 0
  ).length;

  return (
    <div className="space-y-6">
      {/* Rule 4: Bright Mock Data Banner */}
      {(data?.isMock || data?.mockAi) && (
        <div className="rounded-2xl bg-amber-500 text-white font-black px-5 py-3 text-sm tracking-wide shadow-md flex items-center justify-between animate-in fade-in">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <span>MOCK DATA, not real AI output</span>
          </div>
          <span className="text-xs font-medium opacity-90 hidden sm:inline">
            Generated using simulated mock data. Configure API credentials in Settings to run live.
          </span>
        </div>
      )}
      {/* Top Action & Control Header */}
      <div className="rounded-2xl border border-border bg-card p-6 shadow-sm space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-xl font-bold text-foreground">Step 3: Visual Assets & Images</h2>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-800 border border-emerald-200">
                {completedSlotsCount} of 7 slots ready
              </span>
              {data?.totalCost !== undefined && (
                <span className="rounded-full bg-surface px-2.5 py-0.5 text-xs font-mono font-semibold text-foreground border border-border flex items-center gap-1">
                  <DollarSign className="h-3 w-3 text-emerald-600" />
                  <span>Cost so far: ${Number(data.totalCost).toFixed(4)}</span>
                </span>
              )}
            </div>
            <p className="mt-1 text-xs text-muted-foreground max-w-2xl leading-relaxed">
              Generate 2 variants per slot from your strategy plan using real product photos as reference. Slot 1 is the Amazon Pure White main hero with Sharp border verification.
            </p>
          </div>

          {/* Text Mode Toggle */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center rounded-xl bg-surface p-1 text-xs border border-border">
              <button
                type="button"
                onClick={() => handleTextModeToggle("textless_for_overlay")}
                className={`rounded-lg px-3 py-1.5 font-semibold transition-all ${
                  textMode === "textless_for_overlay"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Text added in Editor
              </button>
              <button
                type="button"
                onClick={() => handleTextModeToggle("with_text")}
                className={`rounded-lg px-3 py-1.5 font-semibold transition-all ${
                  textMode === "with_text"
                    ? "bg-card text-foreground shadow-xs"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                AI draws text
              </button>
            </div>

            {/* Download Prompts Markdown */}
            <a
              href={`/api/listings/${listingId}/images/download-prompts`}
              download={`prompts_${listingId}.md`}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-foreground hover:bg-surface shadow-xs transition-colors"
              title="Download all 7 slot prompts as one markdown file"
            >
              <Download className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Download Prompts (.md)</span>
            </a>

            {/* Generate All Button */}
            <button
              type="button"
              onClick={handleGenerateAll}
              disabled={!!activeJobId}
              className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-primary/90 disabled:opacity-50 transition-colors"
            >
              {activeJobId ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Generating... {job?.progress || 0}%</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Generate All 7 Slots</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Live Job Progress Bar */}
        {activeJobId && (
          <div className="rounded-xl border border-orange-200 bg-orange-50/50 p-4 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-foreground">
              <span className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-primary" />
                Generating visual variants and running Vision QA verification...
              </span>
              <span className="font-mono text-primary">{job?.progress || 0}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full bg-primary transition-all duration-500 ease-out"
                style={{ width: `${job?.progress || 5}%` }}
              />
            </div>
          </div>
        )}

        {/* Fallback Model Notice */}
        {(data?.usedFallback || data?.fallbackNotice) && (
          <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900 shadow-2xs">
            <Sparkles className="h-4 w-4 text-amber-600 shrink-0" />
            <span className="font-semibold">Model Notice:</span>
            <span>{data.fallbackNotice || "Used fallback model for image prompt synthesis or Vision QA"}</span>
          </div>
        )}
      </div>

      {/* 7 Slots Section */}
      <div className="space-y-6">
        {[1, 2, 3, 4, 5, 6, 7].map((slotNum) => {
          const slotVariants: any[] = slotAssets[slotNum] || [];
          const currentStrat = strategySlots.find((s: any) => s.slot === slotNum);
          const prompt = slotPrompts[slotNum] || "";
          const chosenVariantIdx = slotVariantPick[slotNum] ?? (slotVariants.findIndex((v) => v.isSelected) !== -1 ? slotVariants.findIndex((v) => v.isSelected) : 0);
          const activeAsset = slotVariants[chosenVariantIdx] || slotVariants[0] || null;

          // Parse QA data if present
          let qaResult: VisionQAResult | null = null;
          if (activeAsset?.qaJson) {
            try {
              qaResult = JSON.parse(activeAsset.qaJson);
            } catch {}
          }

          const isSlot1 = slotNum === 1;

          return (
            <div
              key={slotNum}
              className={`rounded-2xl border bg-white p-6 shadow-sm space-y-5 transition-all ${
                isSlot1 ? "border-primary/40 ring-1 ring-primary/20 bg-card" : "border-border bg-card"
              }`}
            >
              {/* Slot Header */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-border pb-4">
                <div className="flex items-center gap-3">
                  <div
                    className={`flex h-8 w-8 items-center justify-center rounded-xl font-bold text-xs ${
                      isSlot1
                        ? "bg-primary text-primary-foreground shadow-xs"
                        : "bg-surface text-foreground border border-border"
                    }`}
                  >
                    #{slotNum}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold text-foreground">
                        {isSlot1
                          ? "Main Product Hero (Pure White Background)"
                          : currentStrat?.headline || `Slot ${slotNum}: Visual Asset`}
                      </h3>
                      {currentStrat?.aida && (
                        <span className="rounded-full bg-surface text-foreground border border-border text-[10px] font-bold uppercase px-2 py-0.5">
                          {currentStrat.aida}
                        </span>
                      )}
                      {isSlot1 && (
                        <span className="rounded-full bg-primary/10 text-primary text-[10px] font-bold px-2 py-0.5 border border-primary/20">
                          RGB (255,255,255) • ~85% Frame
                        </span>
                      )}
                    </div>
                    {currentStrat?.visual_concept && (
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
                        Concept: {currentStrat.visual_concept}
                      </p>
                    )}
                  </div>
                </div>

                {/* QA Badge & Status */}
                <div className="flex items-center gap-2">
                  {qaResult && (
                    <button
                      type="button"
                      onClick={() => setInspectingQA({ slot: slotNum, qa: qaResult! })}
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold transition-transform hover:scale-105 ${
                        qaResult.verdict === "pass"
                          ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                          : qaResult.verdict === "fix_in_editor"
                          ? "bg-amber-50 text-amber-800 border border-amber-200"
                          : "bg-rose-50 text-rose-800 border border-rose-200"
                      }`}
                      title="Click to view detailed Vision QA analysis"
                    >
                      {qaResult.verdict === "pass" ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      ) : qaResult.verdict === "fix_in_editor" ? (
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5 text-rose-600" />
                      )}
                      <span className="capitalize">{qaResult.verdict.replace(/_/g, " ")}</span>
                    </button>
                  )}

                  {/* Slot 1 Sharp Validation Badges */}
                  {isSlot1 && qaResult?.sharp_check && (
                    <div className="flex items-center gap-1.5 text-[11px]">
                      <span
                        className={`rounded-full px-2 py-0.5 font-bold ${
                          qaResult.sharp_check.borderPureWhite
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-red-50 text-red-700 border border-red-200"
                        }`}
                        title="Perimeter border RGB 255,255,255 test"
                      >
                        Border: {qaResult.sharp_check.borderPureWhite ? "White (Pass)" : "Failed"}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 font-bold ${
                          qaResult.sharp_check.passed
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-amber-50 text-amber-700 border border-amber-200"
                        }`}
                        title="Frame coverage target is ~85%"
                      >
                        Fill: {qaResult.sharp_check.fillPercentage}%
                      </span>
                    </div>
                  )}

                  {/* Copy Prompt Button */}
                  {prompt && (
                    <button
                      type="button"
                      onClick={() => handleCopyPrompt(slotNum, prompt)}
                      className="rounded-lg p-1.5 text-muted-foreground hover:bg-surface hover:text-foreground transition-colors"
                      title="Copy full prompt text"
                    >
                      {copiedSlot === slotNum ? (
                        <Check className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                  )}
                </div>
              </div>

              {/* Main Comparison Area: Original Photo next to Generated Result */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                {/* Left: Original Reference Photo */}
                <div className="space-y-2">
                  <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider block">
                    Original Reference Photo
                  </span>
                  <div className="relative aspect-square w-full rounded-2xl image-review-backdrop bg-neutral-backdrop border border-neutral-backdrop-border overflow-hidden flex items-center justify-center p-4">
                    {primaryRefPhoto ? (
                      <img
                        src={primaryRefPhoto}
                        alt="Original Reference"
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-2 text-muted-foreground">
                        <ImageIcon className="h-10 w-10" />
                        <span className="text-xs font-medium text-muted-foreground">No reference photo</span>
                      </div>
                    )}
                    <div className="absolute top-3 left-3 rounded-full bg-black/60 px-2.5 py-0.5 text-[10px] font-medium text-white backdrop-blur-sm">
                      Product Reference
                    </div>
                  </div>
                </div>

                {/* Right: Generated Result + 2 Variants Picker */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                      Generated Asset (2 Variants)
                    </span>

                    {/* Variant Tabs Picker */}
                    {slotVariants.length > 0 && (
                      <div className="flex items-center gap-1.5">
                        {slotVariants.map((v, vIdx) => {
                          const isPicked = (chosenVariantIdx === vIdx);
                          return (
                            <button
                              key={v.id || vIdx}
                              type="button"
                              onClick={() => handleSelectVariant(slotNum, v.id, vIdx)}
                              className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-all ${
                                isPicked
                                  ? "bg-primary text-primary-foreground shadow-xs"
                                  : "bg-surface text-foreground hover:bg-muted border border-border"
                              }`}
                            >
                              Variant {String.fromCharCode(65 + vIdx)}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Active Generated Image or Empty Dropzone */}
                  <div className="relative aspect-square w-full rounded-2xl image-review-backdrop bg-neutral-backdrop border border-neutral-backdrop-border overflow-hidden flex items-center justify-center p-4">
                    {activeAsset?.imagePath ? (
                      <img
                        src={activeAsset.imagePath}
                        alt={`Generated Slot ${slotNum}`}
                        className="h-full w-full object-contain"
                      />
                    ) : (
                      <div className="flex flex-col items-center gap-3 p-6 text-center">
                        <FileDropzone
                          onFilesChange={(files) => handleDropzoneUpload(slotNum, files)}
                          accept="image/png, image/jpeg, image/webp"
                          maxFiles={1}
                          maxSizeMb={10}
                          label="Drop image here or click to browse"
                          sublabel="Drop image generated at gemini.google.com"
                          disabled={uploadingSlot === slotNum}
                          className="w-full border-dashed"
                        />
                      </div>
                    )}

                    {activeAsset && (
                      <div className="absolute top-3 right-3 flex items-center gap-1.5">
                        <Link
                          href={`/editor?assetId=${activeAsset.id}&listingId=${listingId}`}
                          className="rounded-full bg-primary hover:bg-primary/90 text-white px-3 py-1 text-[11px] font-bold shadow-md flex items-center gap-1 transition-transform hover:scale-105"
                          title="Open this visual in the Editor to customize layers, text, cutout, spot edit"
                        >
                          <Layers className="h-3 w-3" />
                          <span>Open in Editor</span>
                        </Link>
                        <span className="rounded-full bg-black/60 px-2.5 py-1 text-[10px] font-medium text-white backdrop-blur-sm uppercase">
                          {activeAsset.source || "gemini"}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Bottom Controls: Regenerate with Note & Editor Link */}
              <div className="pt-4 border-t border-border flex flex-col md:flex-row md:items-center justify-between gap-4">
                {/* Quick actions */}
                <div className="flex items-center gap-2">
                  {activeAsset && (
                    <>
                      <Link
                        href={`/editor?assetId=${activeAsset.id}&listingId=${listingId}`}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-primary bg-primary/10 hover:bg-primary/20 border border-primary/20 px-3 py-1.5 rounded-xl transition-colors shadow-2xs"
                      >
                        <Layers className="h-3.5 w-3.5" />
                        <span>Edit in Layers Editor</span>
                      </Link>
                      <span className="text-muted-foreground">•</span>
                    </>
                  )}

                  <a
                    href="https://gemini.google.com"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-muted-foreground hover:text-primary hover:underline"
                  >
                    <span>Open gemini.google.com</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>

                {/* Regenerate with Note Box */}
                <div className="flex items-center gap-2 flex-1 max-w-md">
                  <input
                    type="text"
                    placeholder="Regenerate with note (e.g. brighter lighting, tighter crop...)"
                    value={slotNotes[slotNum] || ""}
                    onChange={(e) =>
                      setSlotNotes((prev) => ({ ...prev, [slotNum]: e.target.value }))
                    }
                    className="flex-1 rounded-xl border border-border bg-surface px-3 py-1.5 text-xs text-foreground focus:border-primary focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleRegenerateSlot(slotNum)}
                    disabled={regeneratingSlot === slotNum || !!activeJobId}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50 transition-colors shrink-0"
                  >
                    {regeneratingSlot === slotNum ? (
                      <>
                        <Loader2 className="h-3 w-3 animate-spin" />
                        <span>Working...</span>
                      </>
                    ) : (
                      <>
                        <RefreshCw className="h-3 w-3" />
                        <span>Regenerate</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Vision QA Modal Popover */}
      {inspectingQA && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-lg rounded-2xl bg-card p-6 shadow-2xl space-y-4 border border-border">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-primary" />
                <h3 className="text-sm font-bold text-foreground">
                  Vision QA Breakdown (Slot #{inspectingQA.slot})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectingQA(null)}
                className="text-muted-foreground hover:text-foreground text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between rounded-xl bg-surface p-3 border border-border">
                <span className="font-semibold text-foreground">Overall Verdict</span>
                <span
                  className={`rounded-full px-2.5 py-0.5 font-bold capitalize ${
                    inspectingQA.qa.verdict === "pass"
                      ? "bg-emerald-100 text-emerald-800"
                      : inspectingQA.qa.verdict === "fix_in_editor"
                      ? "bg-amber-100 text-amber-800"
                      : "bg-rose-100 text-rose-800"
                  }`}
                >
                  {inspectingQA.qa.verdict.replace(/_/g, " ")}
                </span>
              </div>

              <div className="flex items-center justify-between rounded-xl bg-surface p-3 border border-border">
                <span className="font-semibold text-foreground">Product Fidelity Score</span>
                <span className="font-mono font-bold text-foreground">
                  {inspectingQA.qa.product_fidelity?.score_0_10 ?? 10} / 10
                </span>
              </div>

              {/* Sharp Check (Slot 1) */}
              {inspectingQA.qa.sharp_check && (
                <div className="rounded-xl border border-primary/20 bg-primary/5 p-3 space-y-1">
                  <span className="font-bold text-primary uppercase text-[11px] block">
                    Sharp Validation Metrics (Slot 1 Main Image)
                  </span>
                  <div className="flex items-center justify-between text-foreground">
                    <span>Border Pure White (RGB 255,255,255):</span>
                    <span className="font-bold">
                      {inspectingQA.qa.sharp_check.borderPureWhite ? "Passed (100% white)" : "Failed"}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-foreground">
                    <span>Product Frame Fill:</span>
                    <span className="font-bold">
                      {inspectingQA.qa.sharp_check.fillPercentage}% (Target: ~85%)
                    </span>
                  </div>
                </div>
              )}

              {/* Differences */}
              {inspectingQA.qa.product_fidelity?.differences?.length > 0 && (
                <div>
                  <span className="font-semibold text-foreground block mb-1">Fidelity Differences:</span>
                  <ul className="list-disc list-inside space-y-0.5 text-muted-foreground">
                    {inspectingQA.qa.product_fidelity.differences.map((d, i) => (
                      <li key={i}>{d}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Text Issues */}
              {inspectingQA.qa.text_issues?.length > 0 && (
                <div>
                  <span className="font-semibold text-red-700 block mb-1">Text Quality Issues:</span>
                  <ul className="list-disc list-inside space-y-0.5 text-red-600">
                    {inspectingQA.qa.text_issues.map((t, i) => (
                      <li key={i}>
                        "{t.text_seen}": {t.problem}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Compliance & Claims Issues */}
              {inspectingQA.qa.compliance_issues?.length > 0 && (
                <div>
                  <span className="font-semibold text-amber-700 block mb-1">Compliance Flags:</span>
                  <ul className="list-disc list-inside space-y-0.5 text-amber-600">
                    {inspectingQA.qa.compliance_issues.map((c, i) => (
                      <li key={i}>{c}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Regenerate Hint */}
              {inspectingQA.qa.regenerate_hint && (
                <div className="rounded-xl border border-border bg-surface p-3">
                  <span className="font-semibold text-foreground block mb-0.5">Regenerate Hint:</span>
                  <p className="text-muted-foreground italic">{inspectingQA.qa.regenerate_hint}</p>
                </div>
              )}
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setInspectingQA(null)}
                className="rounded-full bg-primary px-4 py-1.5 text-xs font-semibold text-primary-foreground hover:bg-primary/90"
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
