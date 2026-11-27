"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  X,
  Layers,
  ArrowRight,
  ExternalLink,
  CheckCircle2,
  Image as ImageIcon,
  FileText,
  Sparkles,
  Download,
  Copy,
  Check,
} from "lucide-react";
import { RunResultsData } from "@/types/scale";
import { cn } from "@/lib/utils";

interface BeforeAfterModalProps {
  isOpen: boolean;
  onClose: () => void;
  run: {
    id: string;
    tool: string;
    masterTitle: string;
    cost?: number;
    createdAt?: string;
    resultsData?: RunResultsData | null;
  } | null;
}

export function BeforeAfterModal({ isOpen, onClose, run }: BeforeAfterModalProps) {
  const [activeTargetIdx, setActiveTargetIdx] = useState(0);
  const [activeTab, setActiveTab] = useState<"visuals" | "copy">("visuals");
  const [copiedText, setCopiedText] = useState<string | null>(null);

  if (!isOpen || !run || !run.resultsData) return null;

  const results = run.resultsData;
  const comparisons = results.comparisons || [];
  const currentComparison = comparisons[activeTargetIdx] || comparisons[0];

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedText(label);
    setTimeout(() => setCopiedText(null), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-5xl rounded-3xl bg-card shadow-2xl border border-border overflow-hidden flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-border bg-surface/50">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-foreground">
                  Scale Run Results (Before / After Grid)
                </h3>
                <span className="px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 text-[10px] font-bold uppercase tracking-wider">
                  {run.tool.replace(/_/g, " ")}
                </span>
              </div>
              <p className="text-xs text-muted-foreground mt-0.5">
                Master: <span className="font-semibold text-foreground">{results.masterTitle}</span> • {results.totalVariantsCount} Scaled Target{results.totalVariantsCount > 1 ? "s" : ""}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-muted-foreground hover:text-muted-foreground hover:bg-surface transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Target Tabs (if batch had multiple targets) & View Toggle */}
        <div className="px-6 py-3 border-b border-border flex items-center justify-between bg-card">
          {/* Target Variations Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto">
            {comparisons.map((c, idx) => (
              <button
                key={idx}
                onClick={() => setActiveTargetIdx(idx)}
                className={cn(
                  "px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all shrink-0",
                  activeTargetIdx === idx
                    ? "bg-primary text-white shadow-xs"
                    : "bg-surface text-muted-foreground hover:bg-muted"
                )}
              >
                Target #{c.targetIndex}: {c.targetLabel}
              </button>
            ))}
          </div>

          {/* Toggle between Visuals and Copy */}
          <div className="flex items-center gap-1 bg-surface p-1 rounded-xl border border-border text-xs">
            <button
              onClick={() => setActiveTab("visuals")}
              className={cn(
                "inline-flex items-center gap-1.5 px-3 py-1 rounded-lg font-semibold transition-all",
                activeTab === "visuals"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <ImageIcon className="h-3.5 w-3.5 text-primary" />
              <span>Visuals (7 Slots)</span>
            </button>
            <button
              onClick={() => setActiveTab("copy")}
              className={cn(
                "inline-flex items-center gap-1.5 px-3 py-1 rounded-lg font-semibold transition-all",
                activeTab === "copy"
                  ? "bg-card text-foreground shadow-xs"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <FileText className="h-3.5 w-3.5 text-blue-600" />
              <span>Copy Comparison</span>
            </button>
          </div>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {/* Action pill: Link to target listing */}
          {currentComparison?.targetListingId && (
            <div className="flex items-center justify-between p-3.5 bg-primary/10/70 border border-primary/20 rounded-2xl text-xs">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <span className="font-semibold text-foreground">
                  Target listing generated successfully:
                </span>
                <span className="font-bold text-primary">{currentComparison.afterTitle}</span>
              </div>
              <Link
                href={`/listings/${currentComparison.targetListingId}`}
                className="inline-flex items-center gap-1 font-bold text-primary hover:underline"
              >
                <span>Open in Listing Studio</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}

          {/* TAB 1: VISUALS (7 SLOTS BEFORE / AFTER GRID) */}
          {activeTab === "visuals" && currentComparison && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-2 border-b border-border text-xs font-bold uppercase tracking-wider text-muted-foreground">
                <span>Before (Master Asset)</span>
                <span>After (Scaled Adaptation)</span>
              </div>

              <div className="space-y-4">
                {currentComparison.slots.map((slotItem) => (
                  <div
                    key={slotItem.slot}
                    className="p-4 rounded-2xl border border-border bg-card shadow-2xs hover:border-border/80 transition-all space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-0.5 rounded-full bg-surface text-foreground font-bold text-[11px]">
                        Slot {slotItem.slot}
                      </span>
                      <span className="text-[11px] text-muted-foreground font-medium">
                        Adaptation: {slotItem.adaptationNote}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                      {/* Before (Master) */}
                      <div className="space-y-2">
                        <div className="relative aspect-square rounded-xl image-review-backdrop bg-neutral-backdrop border border-neutral-backdrop-border overflow-hidden flex items-center justify-center p-2">
                          {slotItem.beforeImagePath ? (
                            <img
                              src={slotItem.beforeImagePath}
                              alt={`Master Slot ${slotItem.slot}`}
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            <div className="text-muted-foreground text-xs text-center p-4">
                              No Master Image
                            </div>
                          )}
                          <div className="absolute top-2 left-2 rounded-full bg-black/60 px-2 py-0.5 text-[9px] font-bold text-white uppercase backdrop-blur-xs">
                            Before
                          </div>
                        </div>
                        <p className="text-xs font-semibold text-foreground">
                          {slotItem.beforeHeadline}
                        </p>
                      </div>

                      {/* After (Scaled) */}
                      <div className="space-y-2">
                        <div className="relative aspect-square rounded-xl image-review-backdrop bg-neutral-backdrop border border-neutral-backdrop-border overflow-hidden flex items-center justify-center p-2">
                          {slotItem.afterImagePath ? (
                            <img
                              src={slotItem.afterImagePath}
                              alt={`Scaled Slot ${slotItem.slot}`}
                              className="h-full w-full object-contain"
                            />
                          ) : (
                            <div className="text-muted-foreground text-xs text-center p-4">
                              Generating Scaled Image...
                            </div>
                          )}
                          <div className="absolute top-2 left-2 rounded-full bg-primary px-2 py-0.5 text-[9px] font-bold text-white uppercase shadow-xs">
                            After ({run.tool})
                          </div>

                          {/* Quick shortcut to open in Editor */}
                          <div className="absolute bottom-2 right-2">
                            <Link
                              href={`/editor?listingId=${currentComparison.targetListingId}`}
                              className="inline-flex items-center gap-1 rounded-full bg-card/95 text-primary border border-primary/20 px-2.5 py-1 text-[11px] font-bold shadow-md hover:bg-primary/10 transition-transform hover:scale-105"
                            >
                              <Layers className="h-3 w-3" />
                              <span>Edit in Editor</span>
                            </Link>
                          </div>
                        </div>
                        <p className="text-xs font-bold text-foreground">
                          {slotItem.afterHeadline}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 2: COPY COMPARISON */}
          {activeTab === "copy" && currentComparison && (
            <div className="space-y-6">
              {/* Title Comparison */}
              <div className="rounded-2xl border border-border p-5 bg-card space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-border">
                  <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                    Listing Title Comparison
                  </span>
                  <button
                    onClick={() => handleCopy(currentComparison.afterTitle, "title")}
                    className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground"
                  >
                    {copiedText === "title" ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>Copy Scaled Title</span>
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-3 bg-surface rounded-xl border border-border text-xs">
                    <span className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">Master Title</span>
                    <p className="font-medium text-foreground">{currentComparison.beforeTitle}</p>
                  </div>
                  <div className="p-3 bg-primary/10/50 rounded-xl border border-primary/20 text-xs">
                    <span className="text-[10px] font-bold text-primary uppercase block mb-1">Scaled Title</span>
                    <p className="font-bold text-foreground">{currentComparison.afterTitle}</p>
                  </div>
                </div>
              </div>

              {/* Bullets Comparison */}
              <div className="rounded-2xl border border-border p-5 bg-card space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-border">
                  <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                    Bullet Points Comparison
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2 text-xs">
                    <span className="text-[10px] font-bold text-muted-foreground uppercase block">Master Bullets</span>
                    {currentComparison.beforeBullets.map((b, i) => (
                      <div key={i} className="p-2.5 rounded-lg bg-surface border border-border text-foreground">
                        • {b}
                      </div>
                    ))}
                  </div>
                  <div className="space-y-2 text-xs">
                    <span className="text-[10px] font-bold text-primary uppercase block">Scaled Bullets</span>
                    {currentComparison.afterBullets.map((b, i) => (
                      <div key={i} className="p-2.5 rounded-lg bg-primary/10/50 border border-primary/20 text-foreground font-medium">
                        • {b}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Description Comparison */}
              <div className="rounded-2xl border border-border p-5 bg-card space-y-3">
                <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider block pb-2 border-b border-border">
                  Description Comparison
                </span>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs leading-relaxed">
                  <div className="p-3 bg-surface rounded-xl border border-border text-foreground">
                    <span className="text-[10px] font-bold text-muted-foreground uppercase block mb-1">Master</span>
                    {currentComparison.beforeDescription}
                  </div>
                  <div className="p-3 bg-primary/10/50 rounded-xl border border-primary/20 text-foreground font-medium">
                    <span className="text-[10px] font-bold text-primary uppercase block mb-1">Scaled</span>
                    {currentComparison.afterDescription}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-border bg-surface/50 flex items-center justify-between">
          <div className="text-xs text-muted-foreground">
            Cost: <span className="font-semibold text-foreground">${(run.cost || 0).toFixed(2)}</span> • Created: {new Date(run.createdAt || "").toLocaleDateString()}
          </div>
          <button
            onClick={onClose}
            className="px-5 py-2 text-xs font-semibold text-foreground hover:bg-muted rounded-xl transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
