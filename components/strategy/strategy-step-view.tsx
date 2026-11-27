"use client";

import React, { useState, useEffect } from "react";
import {
  Sparkles,
  Lock,
  Unlock,
  ArrowUp,
  ArrowDown,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Eye,
  MessageSquare,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  Save,
  Tag,
  Plus,
  Trash2,
  Code2,
  Copy,
  Check,
  X,
  ShieldCheck,
} from "lucide-react";
import { useJob } from "@/hooks/use-job";
import { FullStrategyResult, StrategySlot } from "@/server/services/strategy";

interface StrategyStepViewProps {
  listingId: string;
  product: any;
  brand?: any;
  initialStrategy?: FullStrategyResult | null;
  onStrategyUpdated?: (updated: FullStrategyResult) => void;
}

export function StrategyStepView({
  listingId,
  product,
  brand,
  initialStrategy,
  onStrategyUpdated,
}: StrategyStepViewProps) {
  const [strategyData, setStrategyData] = useState<FullStrategyResult | null>(
    initialStrategy || null
  );
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [isDebugOpen, setIsDebugOpen] = useState(false);
  const [debugTab, setDebugTab] = useState<"inputs" | "prompts" | "raw">("inputs");
  const [debugPromptStep, setDebugPromptStep] = useState<"pa" | "voc" | "cs">("cs");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = (key: string, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  // Poll running job
  const { job } = useJob(activeJobId, 1000);

  // Check if job completed
  useEffect(() => {
    if (job?.status === "completed") {
      // Reload listing strategy
      fetch(`/api/listings/${listingId}/strategy`)
        .then((res) => res.json())
        .then((data) => {
          if (data.strategy) {
            setStrategyData(data.strategy);
            if (onStrategyUpdated) onStrategyUpdated(data.strategy);
          }
        })
        .finally(() => {
          setActiveJobId(null);
        });
    } else if (job?.status === "failed") {
      setActiveJobId(null);
      alert("Strategy generation failed: " + (job.error || "Unknown error"));
    }
  }, [job?.status, listingId, onStrategyUpdated]);

  // Trigger Generation / Regeneration
  const handleGenerateStrategy = async () => {
    try {
      const lockedSlots = strategyData?.strategy?.slots?.filter((s) => s.locked) || [];
      const res = await fetch(`/api/listings/${listingId}/strategy`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lockedSlots }),
      });
      const data = await res.json();
      if (res.ok && data.jobId) {
        setActiveJobId(data.jobId);
      } else {
        alert(data.error || "Failed to trigger strategy generation");
      }
    } catch (err: any) {
      alert("Error: " + err.message);
    }
  };

  // Slot editing handlers
  const handleUpdateSlot = (slotIndex: number, field: keyof StrategySlot, value: any) => {
    if (!strategyData) return;
    const updatedSlots = [...strategyData.strategy.slots];
    updatedSlots[slotIndex] = {
      ...updatedSlots[slotIndex],
      [field]: value,
    };
    setStrategyData({
      ...strategyData,
      strategy: {
        ...strategyData.strategy,
        slots: updatedSlots,
      },
    });
  };

  const handleToggleLock = (slotIndex: number) => {
    if (!strategyData) return;
    const isLocked = !!strategyData.strategy.slots[slotIndex].locked;
    handleUpdateSlot(slotIndex, "locked", !isLocked);
  };

  const handleMoveSlot = (fromIndex: number, toIndex: number) => {
    if (!strategyData) return;
    if (toIndex < 0 || toIndex >= strategyData.strategy.slots.length) return;

    const newSlots = [...strategyData.strategy.slots];
    const [moved] = newSlots.splice(fromIndex, 1);
    newSlots.splice(toIndex, 0, moved);

    // Renumber slots 1 to 7
    const renumbered = newSlots.map((s, idx) => ({ ...s, slot: idx + 1 }));

    setStrategyData({
      ...strategyData,
      strategy: {
        ...strategyData.strategy,
        slots: renumbered,
      },
    });
  };

  // Save changes to database
  const handleSaveChanges = async () => {
    if (!strategyData) return;
    setSaving(true);
    setSaveMessage(null);
    try {
      const res = await fetch(`/api/listings/${listingId}/strategy`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ strategy: strategyData }),
      });
      if (res.ok) {
        setSaveMessage("Strategy changes saved successfully!");
        setTimeout(() => setSaveMessage(null), 3000);
        if (onStrategyUpdated) onStrategyUpdated(strategyData);
      } else {
        const err = await res.json();
        alert(err.error || "Failed to save strategy");
      }
    } catch (err: any) {
      alert("Save failed: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const unverifiedClaims =
    strategyData?.strategy?.differentiators?.filter((d) => !d.verified) || [];

  return (
    <div className="space-y-6">
      {/* Rule 4: Bright Mock Data Banner */}
      {strategyData?.isMock && (
        <div className="rounded-2xl bg-amber-500 text-white font-black px-5 py-3 text-sm tracking-wide shadow-md flex items-center justify-between animate-in fade-in">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <span>MOCK DATA, not real AI output</span>
          </div>
          <span className="text-xs font-medium opacity-90 hidden sm:inline">
            Worker/Web is running in MOCK mode. Configure GEMINI_API_KEY in Settings to run live.
          </span>
        </div>
      )}

      {/* Rule 5: Product-Mismatch Guard Banner */}
      {strategyData?.strategyMismatch && (
        <div className="rounded-2xl bg-red-50 border-2 border-red-300 p-6 text-red-900 shadow-sm space-y-3 animate-in fade-in">
          <div className="flex items-center gap-2 text-red-700 font-bold text-base">
            <ShieldAlert className="h-5 w-5 shrink-0" />
            <span>Strategy did not match this product</span>
          </div>
          <p className="text-xs text-red-700 leading-relaxed">
            The strategy generated was rejected by the product-mismatch guard because its product type or category did not correspond with this product&apos;s title and photos (e.g. sample fixture contamination). Mismatched output has been discarded.
          </p>
          {strategyData.mismatchReason && (
            <div className="text-[11px] font-mono bg-red-100/70 p-2.5 rounded-xl text-red-800">
              Reason: {strategyData.mismatchReason}
            </div>
          )}
          <button
            onClick={handleGenerateStrategy}
            disabled={!!activeJobId}
            className="inline-flex items-center gap-2 rounded-full bg-red-600 px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-red-700 disabled:opacity-50 transition-colors"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Regenerate Strategy Now</span>
          </button>
        </div>
      )}

      {/* Top Banner / Generator Trigger */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-2xl border border-border bg-card p-6 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-foreground">
              Step 1: Creative Strategy
            </h2>
            {strategyData && !strategyData.strategyMismatch && (
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 border border-emerald-200">
                Strategy Ready
              </span>
            )}
            {strategyData?.isMock && (
              <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-bold text-amber-700 border border-amber-200">
                Mock Mode
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-muted-foreground max-w-xl">
            Ogilvy-style e-commerce creative strategy: customer psychology, pain points, objection handling, and a high-converting 7-slot visual blueprint.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Rule 6: Debug link */}
          {strategyData?.debug && (
            <button
              type="button"
              onClick={() => setIsDebugOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-2 text-xs font-semibold text-foreground shadow-sm hover:bg-surface transition-colors"
              title="Inspect exact prompts sent to model and raw responses (API keys never shown)"
            >
              <Code2 className="h-3.5 w-3.5 text-muted-foreground" />
              <span>Debug</span>
            </button>
          )}

          {strategyData && !strategyData.strategyMismatch && (
            <button
              onClick={handleSaveChanges}
              disabled={saving || !!activeJobId}
              className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold text-foreground shadow-sm hover:bg-surface disabled:opacity-50 transition-colors"
            >
              {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
              Save Edits
            </button>
          )}

          <button
            onClick={handleGenerateStrategy}
            disabled={!!activeJobId}
            className="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-primary/90 disabled:opacity-50 transition-colors"
          >
            {activeJobId ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Analyzing... {job?.progress || 0}%
              </>
            ) : strategyData ? (
              <>
                <RefreshCw className="h-3.5 w-3.5" />
                Regenerate Strategy
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                Generate Strategy
              </>
            )}
          </button>
        </div>
      </div>

      {/* Save Success Notice */}
      {saveMessage && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-800">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <span>{saveMessage}</span>
        </div>
      )}

      {/* Fallback Model Notice */}
      {strategyData?.notice && (
        <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          <Sparkles className="h-4 w-4 text-amber-600 shrink-0" />
          <span>
            {strategyData.notice} (Model: <span className="font-mono font-bold">{strategyData.modelUsed}</span>)
          </span>
        </div>
      )}

      {/* Progress Bar during active generation job */}
      {activeJobId && (
        <div className="rounded-2xl border border-primary/20 bg-primary/5 p-6 shadow-sm space-y-3">
          <div className="flex items-center justify-between text-xs font-bold text-foreground">
            <span className="flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-primary" />
              {job?.progress && job.progress < 35
                ? "Analyzing product visual features & packaging..."
                : job?.progress && job.progress < 70
                ? "Mining customer reviews for desires & objections..."
                : "Synthesizing Ogilvy-style AIDA 7-image strategy..."}
            </span>
            <span className="font-mono text-primary">{job?.progress || 0}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div
              className="h-full bg-primary transition-all duration-500 ease-out"
              style={{ width: `${job?.progress || 10}%` }}
            />
          </div>
        </div>
      )}

      {/* Warning List for Unverified Claims */}
      {unverifiedClaims.length > 0 && !strategyData?.strategyMismatch && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-5 shadow-sm">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 shrink-0 text-amber-600 mt-0.5" />
            <div className="space-y-1.5 flex-1">
              <h4 className="text-xs font-bold text-amber-900 uppercase tracking-wider">
                Unverified Claims Warning ({unverifiedClaims.length} need proof)
              </h4>
              <p className="text-xs text-amber-800 leading-relaxed">
                Amazon aggressively suppresses listings with unsubstantiated claims, fake &quot;#1&quot; badges, or unevidenced awards. Confirm that you hold documentation for these statements before using them in images or copy:
              </p>
              <ul className="mt-2 space-y-1 text-xs text-amber-900 list-disc list-inside">
                {unverifiedClaims.map((claim, idx) => (
                  <li key={idx}>
                    <span className="font-semibold">&quot;{claim.claim}&quot;</span>
                    {claim.evidence && (
                      <span className="text-amber-700 text-[11px] ml-1">
                        — {claim.evidence}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Empty State before first generation */}
      {!strategyData && !activeJobId && (
        <div className="flex min-h-[380px] flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card p-12 text-center shadow-sm">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-orange-50 text-primary">
            <Sparkles className="h-7 w-7" />
          </div>
          <h3 className="mt-4 text-base font-bold text-foreground">
            No Creative Strategy Generated Yet
          </h3>
          <p className="mt-1 max-w-sm text-xs text-muted-foreground leading-relaxed">
            Click &quot;Generate Strategy&quot; above to run the 3-step reasoning pipeline: Product Analysis, Customer Voice Mining, and AIDA 7-Slot Planning.
          </p>
          <button
            onClick={handleGenerateStrategy}
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-primary/90 transition-colors"
          >
            <Sparkles className="h-4 w-4" />
            Generate Strategy Now
          </button>
        </div>
      )}

      {/* Generated Strategy Content (Only rendered if no mismatch) */}
      {strategyData && !strategyData.strategyMismatch && (
        <div className="space-y-8">
          {/* Section 1: Customer Psychology & Strategy Foundation */}
          <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
            <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider mb-4 flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-primary" />
              Strategic Positioning Foundation
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="rounded-xl bg-surface p-4 border border-border">
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                  Target Customer & Emotion
                </span>
                <p className="mt-1 text-xs text-foreground font-medium leading-relaxed">
                  {strategyData.strategy.customer || "Discerning quality-conscious buyers."}
                </p>
              </div>

              <div className="rounded-xl bg-surface p-4 border border-border">
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                  Core Pain & Inertia (Doing Nothing)
                </span>
                <p className="mt-1 text-xs text-foreground font-medium leading-relaxed">
                  <span className="text-red-700 font-semibold">Pain:</span> {strategyData.strategy.pain}
                  <br />
                  <span className="text-muted-foreground mt-1 block">
                    <span className="font-semibold text-foreground">Inertia:</span> {strategyData.strategy.inertia}
                  </span>
                </p>
              </div>

              <div className="rounded-xl bg-surface p-4 border border-border">
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">
                  Who This Product Is NOT For
                </span>
                <p className="mt-1 text-xs text-muted-foreground leading-relaxed">
                  {strategyData.strategy.not_for || "No exclusions noted."}
                </p>
              </div>
            </div>

            {/* Differentiators & Objections */}
            <div className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6 pt-6 border-t border-border">
              <div>
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-2">
                  Key Differentiators vs Alternatives
                </span>
                <ul className="space-y-2">
                  {strategyData.strategy.differentiators.map((diff, i) => (
                    <li
                      key={i}
                      className="flex items-start gap-2 text-xs bg-surface/60 p-2.5 rounded-xl border border-border"
                    >
                      <CheckCircle2
                        className={`h-4 w-4 shrink-0 mt-0.5 ${
                          diff.verified ? "text-emerald-500" : "text-amber-500"
                        }`}
                      />
                      <div>
                        <span className="font-semibold text-foreground">{diff.claim}</span>
                        {diff.evidence && (
                          <span className="block text-[11px] text-muted-foreground mt-0.5">
                            Evidence: {diff.evidence}
                          </span>
                        )}
                        {!diff.verified && (
                          <span className="inline-block mt-1 text-[10px] bg-amber-100 text-amber-800 font-bold px-2 py-0.5 rounded-full">
                            Unverified Claim
                          </span>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <span className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider block mb-2">
                  Top Objections & Slot Handlers
                </span>
                <ul className="space-y-2">
                  {strategyData.strategy.objections.map((obj, i) => (
                    <li
                      key={i}
                      className="flex items-start justify-between gap-3 text-xs bg-surface/60 p-2.5 rounded-xl border border-border"
                    >
                      <div className="flex items-start gap-2">
                        <MessageSquare className="h-4 w-4 shrink-0 text-blue-500 mt-0.5" />
                        <span className="text-foreground font-medium">{obj.objection}</span>
                      </div>
                      <span className="shrink-0 rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-blue-700 border border-blue-200">
                        Slot #{obj.answered_by_slot}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Section 2: Voice of Customer Summary */}
          {strategyData.voc && (
            <div className="rounded-2xl border border-border bg-card p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-xs font-bold text-muted-foreground uppercase tracking-wider flex items-center gap-2">
                  <MessageSquare className="h-4 w-4 text-blue-600" />
                  Voice of Customer Insights & Evidence
                </h3>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                    strategyData.voc.confidence === "high"
                      ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      : "bg-amber-50 text-amber-700 border border-amber-200"
                  }`}
                >
                  {strategyData.voc.confidence} Confidence
                </span>
              </div>

              {strategyData.voc.note && (
                <p className="text-xs text-amber-800 bg-amber-50/70 p-3 rounded-xl border border-amber-200 mb-4">
                  {strategyData.voc.note}
                </p>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                {/* Desires */}
                <div className="space-y-2">
                  <span className="font-bold text-muted-foreground uppercase tracking-wider text-[10px]">
                    Top Desires & Delights
                  </span>
                  <div className="space-y-2">
                    {strategyData.voc.top_desires.map((desire, i) => (
                      <div key={i} className="p-3 bg-surface rounded-xl border border-border">
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-semibold text-foreground">{desire.theme}</span>
                          <span className="text-[10px] text-muted-foreground uppercase font-mono">
                            {desire.frequency} frequency
                          </span>
                        </div>
                        {desire.evidence_phrases.length > 0 && (
                          <p className="text-[11px] text-muted-foreground italic">
                            &quot;{desire.evidence_phrases.join("&quot;, &quot;")}&quot;
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Customer Vocabulary */}
                <div className="space-y-2">
                  <span className="font-bold text-muted-foreground uppercase tracking-wider text-[10px]">
                    Customer Verbatim Vocabulary & Quotes
                  </span>
                  <div className="flex flex-wrap gap-1.5 p-3 bg-surface rounded-xl border border-border">
                    {strategyData.voc.language_customers_use.map((phrase, i) => (
                      <span
                        key={i}
                        className="rounded-lg bg-card px-2.5 py-1 text-xs text-foreground border border-border shadow-xs font-medium"
                      >
                        &quot;{phrase}&quot;
                      </span>
                    ))}
                  </div>

                  {strategyData.voc.competitor_gaps && strategyData.voc.competitor_gaps.length > 0 && (
                    <div className="pt-2">
                      <span className="font-bold text-muted-foreground uppercase tracking-wider text-[10px] block mb-1.5">
                        Competitor Vulnerabilities to Exploit
                      </span>
                      <ul className="space-y-1.5">
                        {strategyData.voc.competitor_gaps.map((gap, i) => (
                          <li
                            key={i}
                            className="p-2 bg-primary/5 rounded-lg border border-primary/20 text-[11px] text-foreground"
                          >
                            • {gap}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Section 3: Visual Slot Blueprint (Slots 1 to 7) */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-foreground">
                  7-Image Visual Blueprint (AIDA Framework)
                </h3>
                <p className="text-xs text-muted-foreground">
                  Slots follow Attention (Slot 1), Interest (Slots 2-3), Desire (Slots 4-6), and Action (Slot 7). Lock any slot to preserve it when regenerating.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              {strategyData.strategy.slots.map((slot, index) => {
                const wordCount = slot.headline.trim().split(/\s+/).filter(Boolean).length;
                const isHeadlineTooLong = wordCount > 7;

                return (
                  <div
                    key={slot.slot}
                    className={`rounded-2xl border bg-card p-5 shadow-sm transition-all ${
                      slot.locked ? "border-amber-300 ring-1 ring-amber-100" : "border-border hover:border-border/80"
                    }`}
                  >
                    {/* Slot Header */}
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
                      <div className="flex items-center gap-2.5">
                        <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-foreground text-xs font-bold text-background">
                          #{slot.slot}
                        </span>
                        <span className="rounded-full bg-muted/70 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-primary">
                          {slot.aida}
                        </span>
                        <span className="text-xs font-semibold text-foreground">
                          Goal: {slot.goal}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleLock(index)}
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
                            slot.locked
                              ? "bg-amber-100 text-amber-800 hover:bg-amber-200"
                              : "bg-surface text-muted-foreground hover:bg-muted border border-border"
                          }`}
                        >
                          {slot.locked ? (
                            <>
                              <Lock className="h-3 w-3 text-amber-700" />
                              <span>Locked</span>
                            </>
                          ) : (
                            <>
                              <Unlock className="h-3 w-3 text-muted-foreground" />
                              <span>Lock Slot</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          disabled={index === 0}
                          onClick={() => handleMoveSlot(index, index - 1)}
                          className="rounded-lg p-1 text-muted-foreground hover:bg-surface disabled:opacity-20"
                          title="Move slot up"
                        >
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={index === strategyData.strategy.slots.length - 1}
                          onClick={() => handleMoveSlot(index, index + 1)}
                          className="rounded-lg p-1 text-muted-foreground hover:bg-surface disabled:opacity-20"
                          title="Move slot down"
                        >
                          <ArrowDown className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    {/* Inputs */}
                    <div className="mt-4 grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-border">
                      {/* Headline */}
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
                            Overlay Headline
                          </label>
                          <span
                            className={`text-[10px] font-mono font-medium ${
                              isHeadlineTooLong ? "text-red-600 font-bold" : "text-muted-foreground"
                            }`}
                          >
                            {wordCount} / 7 words {isHeadlineTooLong && "(Too long!)"}
                          </span>
                        </div>
                        <input
                          type="text"
                          value={slot.headline}
                          onChange={(e) => handleUpdateSlot(index, "headline", e.target.value)}
                          placeholder="Short punchy headline (<= 7 words)"
                          className={`w-full rounded-xl border px-3 py-2 text-xs font-semibold text-foreground focus:outline-none focus:ring-1 ${
                            isHeadlineTooLong
                              ? "border-red-300 focus:border-red-500 focus:ring-red-500"
                              : "border-border bg-surface text-foreground focus:border-primary focus:ring-primary"
                          }`}
                        />
                      </div>

                      {/* Supporting Points */}
                      <div>
                        <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">
                          Supporting Points (comma separated)
                        </label>
                        <input
                          type="text"
                          value={slot.supporting_points.join(", ")}
                          onChange={(e) =>
                            handleUpdateSlot(
                              index,
                              "supporting_points",
                              e.target.value.split(",").map((p) => p.trim())
                            )
                          }
                          placeholder="Benefit 1, Benefit 2, Proof"
                          className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                        />
                      </div>

                      {/* Visual Concept */}
                      <div className="md:col-span-2">
                        <label className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider mb-1 block">
                          Visual Concept & Scene
                        </label>
                        <textarea
                          rows={2}
                          value={slot.visual_concept}
                          onChange={(e) => handleUpdateSlot(index, "visual_concept", e.target.value)}
                          placeholder="Description of the scene, camera angle, lighting, and composition..."
                          className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-foreground focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary"
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Rule 6: Strategy Debug Modal */}
      {isDebugOpen && strategyData?.debug && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 sm:p-6 animate-in fade-in">
          <div className="relative w-full max-w-4xl max-h-[90vh] bg-card rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-border">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-border bg-surface/70">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-muted text-primary">
                  <Code2 className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground">
                    Strategy Generation AI Debugger
                  </h3>
                  <p className="text-[11px] text-muted-foreground">
                    Exact prompts, input verification, and raw model output. API keys are strictly masked.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsDebugOpen(false)}
                className="rounded-full p-1.5 text-muted-foreground hover:bg-surface hover:text-foreground transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Navigation Tabs */}
            <div className="flex items-center gap-1 px-6 pt-3 border-b border-border bg-card">
              <button
                type="button"
                onClick={() => setDebugTab("inputs")}
                className={`px-4 py-2 text-xs font-semibold border-b-2 transition-all ${
                  debugTab === "inputs"
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                1. Inputs Verified ({strategyData.debug.inputs.photoCount} photos, {strategyData.debug.inputs.reviewsCount} reviews)
              </button>
              <button
                type="button"
                onClick={() => setDebugTab("prompts")}
                className={`px-4 py-2 text-xs font-semibold border-b-2 transition-all ${
                  debugTab === "prompts"
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                2. Exact Prompts Sent
              </button>
              <button
                type="button"
                onClick={() => setDebugTab("raw")}
                className={`px-4 py-2 text-xs font-semibold border-b-2 transition-all ${
                  debugTab === "raw"
                    ? "border-primary text-primary"
                    : "border-transparent text-muted-foreground hover:text-foreground"
                }`}
              >
                3. Raw Model Responses
              </button>
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {/* Tab 1: Inputs Verified */}
              {debugTab === "inputs" && (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3 rounded-xl bg-surface border border-border">
                      <span className="text-[10px] uppercase font-bold text-muted-foreground block">Product Photos</span>
                      <span className="text-sm font-bold text-foreground">
                        {strategyData.debug.inputs.photoCount} Photos
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-surface border border-border">
                      <span className="text-[10px] uppercase font-bold text-muted-foreground block">Customer Reviews</span>
                      <span className="text-sm font-bold text-foreground">
                        {strategyData.debug.inputs.reviewsCount} Product ({strategyData.debug.inputs.competitorReviewsCount} Comp)
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-surface border border-border">
                      <span className="text-[10px] uppercase font-bold text-muted-foreground block">Key Features / Bullets</span>
                      <span className="text-sm font-bold text-foreground">
                        {strategyData.debug.inputs.bulletsCount} Bullets
                      </span>
                    </div>
                    <div className="p-3 rounded-xl bg-surface border border-border">
                      <span className="text-[10px] uppercase font-bold text-muted-foreground block">Price / Category</span>
                      <span className="text-sm font-bold text-foreground truncate block">
                        {strategyData.debug.inputs.price || "N/A"}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="text-xs font-bold text-foreground">Full Title Passed:</span>
                    <div className="p-3 bg-surface rounded-xl text-xs font-mono text-foreground border border-border select-all">
                      {strategyData.debug.inputs.productTitle}
                    </div>
                  </div>

                  {strategyData.debug.inputs.bullets.length > 0 && (
                    <div className="space-y-2">
                      <span className="text-xs font-bold text-foreground">Bullets Passed to Model:</span>
                      <ul className="space-y-1.5 p-3 bg-surface rounded-xl text-xs text-foreground border border-border">
                        {strategyData.debug.inputs.bullets.map((b, i) => (
                          <li key={i} className="flex items-start gap-1.5">
                            <span className="font-bold text-muted-foreground shrink-0">{i + 1}.</span>
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {strategyData.debug.inputs.descriptionSnippet && (
                    <div className="space-y-2">
                      <span className="text-xs font-bold text-foreground">
                        Description Snippet ({strategyData.debug.inputs.descriptionLength} chars):
                      </span>
                      <div className="p-3 bg-surface rounded-xl text-xs text-muted-foreground border border-border line-clamp-4">
                        {strategyData.debug.inputs.descriptionSnippet}...
                      </div>
                    </div>
                  )}

                  {strategyData.debug.inputs.photoPaths.length > 0 && (
                    <div className="space-y-2">
                      <span className="text-xs font-bold text-foreground">Photos Analyzed:</span>
                      <div className="flex flex-wrap gap-2">
                        {strategyData.debug.inputs.photoPaths.map((p, i) => (
                          <div key={i} className="h-16 w-16 rounded-lg image-review-backdrop bg-neutral-backdrop border border-neutral-backdrop-border overflow-hidden p-1">
                            <img src={p} alt="" className="h-full w-full object-contain" />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Tab 2: Exact Prompts Sent */}
              {debugTab === "prompts" && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDebugPromptStep("pa")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        debugPromptStep === "pa"
                          ? "bg-primary text-white"
                          : "bg-surface text-foreground hover:bg-muted border border-border"
                      }`}
                    >
                      Step 1: Product Analysis Prompt
                    </button>
                    <button
                      type="button"
                      onClick={() => setDebugPromptStep("voc")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        debugPromptStep === "voc"
                          ? "bg-primary text-white"
                          : "bg-surface text-foreground hover:bg-muted border border-border"
                      }`}
                    >
                      Step 2: Voice of Customer Prompt
                    </button>
                    <button
                      type="button"
                      onClick={() => setDebugPromptStep("cs")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        debugPromptStep === "cs"
                          ? "bg-primary text-white"
                          : "bg-surface text-foreground hover:bg-muted border border-border"
                      }`}
                    >
                      Step 3: Creative Strategy Prompt
                    </button>
                  </div>

                  {(() => {
                    const promptContent =
                      debugPromptStep === "pa"
                        ? strategyData.debug.prompts.productAnalysis
                        : debugPromptStep === "voc"
                        ? strategyData.debug.prompts.voiceOfCustomer
                        : strategyData.debug.prompts.creativeStrategy;
                    const keyName = `prompt-${debugPromptStep}`;

                    return (
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => handleCopy(keyName, promptContent)}
                          className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-md bg-surface text-foreground px-2.5 py-1 text-xs hover:bg-muted border border-border transition-colors"
                        >
                          {copiedKey === keyName ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>Copy Prompt</span>
                            </>
                          )}
                        </button>
                        <pre className="font-mono text-xs whitespace-pre-wrap bg-surface/50 text-foreground p-4 rounded-2xl max-h-[50vh] overflow-y-auto leading-relaxed border border-border">
                          {promptContent}
                        </pre>
                      </div>
                    );
                  })()}
                </div>
              )}

              {/* Tab 3: Raw Model Responses */}
              {debugTab === "raw" && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setDebugPromptStep("pa")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        debugPromptStep === "pa"
                          ? "bg-primary text-white"
                          : "bg-surface text-foreground hover:bg-muted border border-border"
                      }`}
                    >
                      Step 1 Raw Output
                    </button>
                    <button
                      type="button"
                      onClick={() => setDebugPromptStep("voc")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        debugPromptStep === "voc"
                          ? "bg-primary text-white"
                          : "bg-surface text-foreground hover:bg-muted border border-border"
                      }`}
                    >
                      Step 2 Raw Output
                    </button>
                    <button
                      type="button"
                      onClick={() => setDebugPromptStep("cs")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        debugPromptStep === "cs"
                          ? "bg-primary text-white"
                          : "bg-surface text-foreground hover:bg-muted border border-border"
                      }`}
                    >
                      Step 3 Raw Output
                    </button>
                  </div>

                  {(() => {
                    const rawContent =
                      debugPromptStep === "pa"
                        ? strategyData.debug.rawResponses.productAnalysis
                        : debugPromptStep === "voc"
                        ? strategyData.debug.rawResponses.voiceOfCustomer
                        : strategyData.debug.rawResponses.creativeStrategy;
                    const stringified =
                      typeof rawContent === "string"
                        ? rawContent
                        : JSON.stringify(rawContent, null, 2);
                    const keyName = `raw-${debugPromptStep}`;

                    return (
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => handleCopy(keyName, stringified)}
                          className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-md bg-surface text-foreground px-2.5 py-1 text-xs hover:bg-muted border border-border transition-colors"
                        >
                          {copiedKey === keyName ? (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>Copy Raw JSON</span>
                            </>
                          )}
                        </button>
                        <pre className="font-mono text-xs whitespace-pre-wrap bg-surface/50 text-success p-4 rounded-2xl max-h-[50vh] overflow-y-auto leading-relaxed border border-border">
                          {stringified}
                        </pre>
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-between px-6 py-3 border-t border-border bg-surface/70 text-[11px] text-muted-foreground">
              <span className="flex items-center gap-1.5 font-medium">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                API keys and credentials are never exposed or logged.
              </span>
              <button
                type="button"
                onClick={() => setIsDebugOpen(false)}
                className="px-4 py-1.5 rounded-full bg-surface text-foreground text-xs font-semibold hover:bg-muted border border-border transition-colors"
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
