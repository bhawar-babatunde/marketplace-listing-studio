"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  SlidersHorizontal,
  RefreshCw,
  Languages,
  Copy,
  Eye,
  Plus,
  ChevronDown,
  Loader2,
  Trash2,
  CheckCircle2,
  AlertCircle,
  Clock,
  Sparkles,
  ExternalLink,
  ArrowRight,
  RotateCw,
} from "lucide-react";
import { RunWizardModal } from "@/components/scale/run-wizard-modal";
import { BeforeAfterModal } from "@/components/scale/before-after-modal";
import { ScaleToolType, RunResultsData } from "@/types/scale";
import { cn } from "@/lib/utils";

interface HydratedRun {
  id: string;
  tool: ScaleToolType;
  masterListingId: string;
  masterTitle: string;
  targetData: {
    targets?: any[];
    inspirationPhotos?: string[];
    concurrency?: number;
    maxCost?: number;
    extraInstructions?: string;
  } | null;
  resultsData: RunResultsData | null;
  status: "pending" | "running" | "completed" | "failed";
  progress: number;
  cost?: number;
  error?: string | null;
  createdAt: string;
  finishedAt?: string | null;
}

const scaleTools: Array<{
  id: ScaleToolType;
  title: string;
  desc: string;
  icon: any;
  color: string;
  tag: string;
}> = [
  {
    id: "variant",
    title: "Variant",
    desc: "Swap color, size, or flavor while keeping the master layout and brand style intact.",
    icon: RefreshCw,
    color: "from-blue-500 to-cyan-500",
    tag: "A/B & SKUs",
  },
  {
    id: "translate",
    title: "Translate",
    desc: "Adapt listing copy and on-image text for a new marketplace language and units.",
    icon: Languages,
    color: "from-indigo-500 to-purple-500",
    tag: "Global Expansion",
  },
  {
    id: "different_product",
    title: "Different Product",
    desc: "Keep the proven story rhythm and brand aesthetic, but rewrite facts for a new catalog item.",
    icon: Copy,
    color: "from-emerald-500 to-teal-500",
    tag: "Catalog Clone",
  },
  {
    id: "steal_the_look",
    title: "Steal the Look",
    desc: "Extract visual palette, typography feel, and layout rhythm without copying proprietary logos.",
    icon: Eye,
    color: "from-orange-500 to-amber-500",
    tag: "Style Extract",
  },
];

export default function ScalePage() {
  const [runs, setRuns] = useState<HydratedRun[]>([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Modals state
  const [wizardOpen, setWizardOpen] = useState(false);
  const [selectedTool, setSelectedTool] = useState<ScaleToolType>("variant");
  const [initialMasterId, setInitialMasterId] = useState<string | undefined>(undefined);
  const [resultsRun, setResultsRun] = useState<HydratedRun | null>(null);

  // Check URL query parameters for pre-filling run
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const toolParam = params.get("tool") as ScaleToolType | null;
      const masterParam = params.get("masterListingId");
      if (masterParam) {
        setInitialMasterId(masterParam);
      }
      if (toolParam && ["variant", "translate", "different_product", "steal_the_look"].includes(toolParam)) {
        setSelectedTool(toolParam);
        setWizardOpen(true);
      } else if (masterParam) {
        setWizardOpen(true);
      }
    }
  }, []);

  // Dropdown state
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const fetchRuns = async (isBackground = false) => {
    if (!isBackground) setIsRefreshing(true);
    try {
      const res = await fetch("/api/scale/runs");
      if (res.ok) {
        const data = await res.json();
        setRuns(data.runs || []);
      }
    } catch (err) {
      console.error("Failed to fetch runs:", err);
    } finally {
      setLoading(false);
      if (!isBackground) setIsRefreshing(false);
    }
  };

  useEffect(() => {
    fetchRuns();
  }, []);

  // Poll while runs are active (pending or running)
  useEffect(() => {
    const hasActiveRun = runs.some((r) => r.status === "pending" || r.status === "running");
    if (!hasActiveRun) return;

    const interval = setInterval(() => {
      fetchRuns(true);
    }, 2500);

    return () => clearInterval(interval);
  }, [runs]);

  const handleOpenWizard = (tool: ScaleToolType) => {
    setSelectedTool(tool);
    setDropdownOpen(false);
    setWizardOpen(true);
  };

  const handleDeleteRun = async (e: React.MouseEvent, runId: string) => {
    e.stopPropagation();
    if (!confirm("Are you sure you want to delete this run record?")) return;

    try {
      const res = await fetch(`/api/scale/runs/${runId}`, { method: "DELETE" });
      if (res.ok) {
        setRuns((prev) => prev.filter((r) => r.id !== runId));
        if (resultsRun?.id === runId) setResultsRun(null);
      }
    } catch (err) {
      console.error("Failed to delete run:", err);
    }
  };

  const getToolMeta = (toolId: ScaleToolType) => {
    return scaleTools.find((t) => t.id === toolId) || scaleTools[0];
  };

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-semibold mb-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Phase 12: Scale with Runs</span>
          </div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight">Scale</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Reinterpret master listings across variations, global marketplaces, or entire catalogs.
          </p>
        </div>

        {/* Start a Run Action */}
        <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => setDropdownOpen(!dropdownOpen)}
            className="flex items-center gap-2 px-5 py-2.5 rounded-full bg-primary hover:bg-primary-hover text-white text-sm font-semibold transition-all shadow-sm active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Start a Run</span>
            <ChevronDown className={cn("w-3.5 h-3.5 ml-0.5 transition-transform", dropdownOpen && "rotate-180")} />
          </button>

          {dropdownOpen && (
            <div className="absolute right-0 mt-2 w-72 bg-card rounded-2xl shadow-xl border border-border py-2 z-30 animate-in fade-in zoom-in-95 duration-150">
              <div className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground border-b border-border">
                Select Scale Tool
              </div>
              {scaleTools.map((t) => {
                const Icon = t.icon;
                return (
                  <button
                    key={t.id}
                    onClick={() => handleOpenWizard(t.id)}
                    className="w-full text-left px-3.5 py-2.5 hover:bg-surface flex items-start gap-3 transition-colors group"
                  >
                    <div
                      className="w-8 h-8 rounded-xl bg-primary-light text-primary border border-primary/20 flex items-center justify-center shrink-0 mt-0.5 shadow-xs"
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-foreground group-hover:text-primary transition-colors flex items-center gap-1.5">
                        {t.title}
                      </div>
                      <div className="text-[11px] text-muted-foreground line-clamp-1">{t.desc}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* 4 Tool Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {scaleTools.map((tool) => {
          const Icon = tool.icon;
          return (
            <div
              key={tool.title}
              onClick={() => handleOpenWizard(tool.id)}
              className="bg-card rounded-3xl p-5 border border-border shadow-sm hover:shadow-md hover:border-primary/40 transition-all group flex flex-col justify-between cursor-pointer"
            >
              <div>
                <div className="flex items-center justify-between mb-3.5">
                  <div
                    className="w-10 h-10 rounded-xl bg-primary-light text-primary border border-primary/20 flex items-center justify-center shadow-xs transition-colors group-hover:bg-primary group-hover:text-primary-foreground"
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-surface text-muted-foreground border border-border">
                    {tool.tag}
                  </span>
                </div>

                <h3 className="text-base font-bold text-foreground group-hover:text-primary transition-colors">
                  {tool.title}
                </h3>
                <p className="text-xs text-muted-foreground mt-1.5 leading-relaxed">{tool.desc}</p>
              </div>

              <div className="mt-5 pt-3 border-t border-border text-[11px] font-semibold text-primary flex items-center justify-between">
                <span>Configure Run</span>
                <ArrowRight className="w-3.5 h-3.5 transform group-hover:translate-x-1 transition-transform" />
              </div>
            </div>
          );
        })}
      </div>

      {/* My Runs (N) Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold text-foreground">My Runs ({runs.length})</h2>
            <button
              onClick={() => fetchRuns(false)}
              disabled={isRefreshing}
              className="text-muted-foreground hover:text-muted-foreground transition-colors p-1 rounded-lg"
              title="Refresh runs"
            >
              <RotateCw className={cn("w-3.5 h-3.5", isRefreshing && "animate-spin text-primary")} />
            </button>
          </div>
          <span className="text-xs text-muted-foreground">Batch queue powered by local SQLite jobs</span>
        </div>

        {loading ? (
          <div className="bg-card rounded-3xl border border-border shadow-sm p-12 text-center flex flex-col items-center justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-primary mb-2" />
            <p className="text-xs text-muted-foreground">Loading your runs...</p>
          </div>
        ) : runs.length === 0 ? (
          <div className="bg-card rounded-3xl border border-border shadow-sm p-12 text-center">
            <div className="w-14 h-14 rounded-2xl bg-surface text-muted-foreground flex items-center justify-center mx-auto mb-3">
              <SlidersHorizontal className="w-6 h-6" />
            </div>
            <h3 className="text-sm font-bold text-foreground">No runs yet</h3>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto mt-1 mb-5">
              Choose a scale tool above to start a batch or variation run.
            </p>
            <button
              onClick={() => handleOpenWizard("variant")}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary text-white text-xs font-semibold hover:bg-primary-hover shadow-xs transition-all"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Start your first run</span>
            </button>
          </div>
        ) : (
          <div className="bg-card rounded-3xl border border-border shadow-sm overflow-hidden">
            <div className="divide-y divide-border">
              {runs.map((run) => {
                const toolMeta = getToolMeta(run.tool);
                const Icon = toolMeta.icon;
                const targetCount = run.targetData?.targets?.length || 1;
                const isRunning = run.status === "running" || run.status === "pending";

                return (
                  <div
                    key={run.id}
                    className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-surface/70 transition-colors"
                  >
                    {/* Tool icon & Info */}
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div
                        className="w-10 h-10 rounded-xl bg-primary-light text-primary border border-primary/20 flex items-center justify-center shrink-0 shadow-xs mt-0.5"
                      >
                        <Icon className="w-5 h-5" />
                      </div>

                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold text-foreground truncate">
                            {run.masterTitle}
                          </span>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-surface text-muted-foreground">
                            {toolMeta.title}
                          </span>
                          <span className="text-[10px] text-muted-foreground">
                            {targetCount} {targetCount === 1 ? "Target" : "Targets"}
                          </span>
                        </div>

                        {/* Sub details / Targets summary */}
                        <div className="text-xs text-muted-foreground mt-1 flex items-center gap-3 flex-wrap">
                          {run.targetData?.targets && run.targetData.targets.length > 0 && (
                            <span className="truncate max-w-md">
                              {run.tool === "translate"
                                ? run.targetData.targets.map((t: any) => `${t.targetLanguage || t.targetMarketplace}`).join(", ")
                                : run.targetData.targets.map((t: any) => t.variantName || t.productTitle || "Target").join(", ")}
                            </span>
                          )}
                          <span className="text-muted-foreground">•</span>
                          <span>{new Date(run.createdAt).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</span>
                          {run.cost !== undefined && run.cost > 0 && (
                            <>
                              <span className="text-muted-foreground">•</span>
                              <span className="font-semibold text-emerald-600">
                                ${run.cost.toFixed(3)}
                              </span>
                            </>
                          )}
                        </div>

                        {/* Error message display if failed */}
                        {run.status === "failed" && run.error && (
                          <div className="mt-2 text-xs text-red-600 flex items-center gap-1.5 bg-red-50 px-2.5 py-1 rounded-lg">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{run.error}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Status & Actions */}
                    <div className="flex items-center gap-4 shrink-0 justify-between lg:justify-end border-t lg:border-t-0 pt-3 lg:pt-0 border-border">
                      {/* Status indicator */}
                      <div className="flex items-center gap-2">
                        {run.status === "completed" && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Completed</span>
                          </span>
                        )}

                        {run.status === "failed" && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-50 text-red-700 border border-red-200">
                            <AlertCircle className="w-3.5 h-3.5" />
                            <span>Failed</span>
                          </span>
                        )}

                        {isRunning && (
                          <div className="flex flex-col items-end">
                            <div className="flex items-center gap-1.5 text-xs font-semibold text-primary mb-1">
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              <span>{run.status === "pending" ? "Queued" : `Processing (${run.progress}%)`}</span>
                            </div>
                            <div className="w-28 h-1.5 bg-surface rounded-full overflow-hidden">
                              <div
                                className="h-full bg-primary transition-all duration-300 rounded-full"
                                style={{ width: `${Math.max(run.progress, 5)}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Action buttons */}
                      <div className="flex items-center gap-2">
                        {run.status === "completed" && (
                          <button
                            onClick={() => setResultsRun(run)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-primary text-white text-xs font-semibold hover:bg-primary-hover transition-colors shadow-xs"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View Results</span>
                          </button>
                        )}

                        <button
                          onClick={(e) => handleDeleteRun(e, run.id)}
                          className="p-1.5 rounded-lg text-muted-foreground hover:text-red-500 hover:bg-red-50 transition-colors"
                          title="Delete run"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Run Wizard Modal */}
      <RunWizardModal
        isOpen={wizardOpen}
        onClose={() => setWizardOpen(false)}
        initialTool={selectedTool}
        initialMasterListingId={initialMasterId}
        onRunStarted={(runId) => {
          fetchRuns(false);
        }}
      />

      {/* Before / After Results Modal */}
      <BeforeAfterModal
        isOpen={!!resultsRun}
        onClose={() => setResultsRun(null)}
        run={resultsRun}
      />
    </div>
  );
}
