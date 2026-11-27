"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  BookOpen,
  Plus,
  FileSpreadsheet,
  Sparkles,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  Clock,
  Layers,
  ArrowRight,
  Trash2,
  Edit2,
  ExternalLink,
  Loader2,
  HelpCircle,
  TrendingUp,
  Target,
  X,
  Check,
} from "lucide-react";
import { PlaybookHypothesis, PlaybookTemplate } from "@/server/services/playbook";
import { cn } from "@/lib/utils";

interface PlaybookItem {
  id: string;
  listingId?: string | null;
  title: string;
  templateType: string;
  status: string;
  hypothesis?: string;
  notes?: string;
  createdAt?: string;
  listing?: {
    id: string;
    platform: string;
    marketplace: string;
    productTitle: string;
    brand: string;
  } | null;
  hypotheses: PlaybookHypothesis[];
}

interface ListingOption {
  id: string;
  platform: string;
  marketplace: string;
  product?: {
    title: string;
    brand?: string;
  };
}

export default function PlaybooksPage() {
  const [playbooks, setPlaybooks] = useState<PlaybookItem[]>([]);
  const [templates, setTemplates] = useState<PlaybookTemplate[]>([]);
  const [listings, setListings] = useState<ListingOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>("all");
  const [expandedId, setExpandedId] = useState<string | null>(null);

  // Modals
  const [showTemplatesModal, setShowTemplatesModal] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedTemplateForUse, setSelectedTemplateForUse] = useState<PlaybookTemplate | null>(null);

  // Creation State
  const [createTitle, setCreateTitle] = useState("");
  const [createListingId, setCreateListingId] = useState("");
  const [createTemplateType, setCreateTemplateType] = useState("custom");
  const [createNotes, setCreateNotes] = useState("");
  const [generatingWithAi, setGeneratingWithAi] = useState(false);
  const [generatedHypotheses, setGeneratedHypotheses] = useState<PlaybookHypothesis[]>([]);
  const [executiveSummary, setExecutiveSummary] = useState("");
  const [savingPlaybook, setSavingPlaybook] = useState(false);

  // Load playbooks, templates, and listings
  const loadData = async () => {
    try {
      setLoading(true);
      const [pbRes, tmplRes, listRes] = await Promise.all([
        fetch("/api/playbooks"),
        fetch("/api/playbooks/templates"),
        fetch("/api/listings"),
      ]);

      if (pbRes.ok) {
        const pbData = await pbRes.json();
        setPlaybooks(pbData.playbooks || []);
      }
      if (tmplRes.ok) {
        const tmplData = await tmplRes.json();
        setTemplates(tmplData.templates || []);
      }
      if (listRes.ok) {
        const listData = await listRes.json();
        setListings(listData.listings || []);
      }
    } catch (err) {
      console.error("Failed to load playbooks data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleUseTemplate = async (template: PlaybookTemplate, listingId?: string) => {
    try {
      setSavingPlaybook(true);
      const res = await fetch("/api/playbooks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: template.title,
          templateType: template.id,
          listingId: listingId || null,
          hypothesis: template.hypotheses,
          notes: template.description,
          status: "active",
        }),
      });

      if (!res.ok) throw new Error("Failed to create playbook from template");
      setShowTemplatesModal(false);
      setSelectedTemplateForUse(null);
      await loadData();
    } catch (err: any) {
      alert(err.message || "Failed to create playbook");
    } finally {
      setSavingPlaybook(false);
    }
  };

  const handleGenerateHypotheses = async () => {
    if (!createListingId) {
      alert("Please select a listing first to generate targeted hypotheses.");
      return;
    }

    try {
      setGeneratingWithAi(true);
      const res = await fetch("/api/playbooks/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listingId: createListingId }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Hypothesis generation failed");
      }

      const data = await res.json();
      setGeneratedHypotheses(data.hypotheses || []);
      setExecutiveSummary(data.executiveSummary || "");
      if (!createTitle) {
        const selectedList = listings.find((l) => l.id === createListingId);
        setCreateTitle(
          selectedList?.product?.title
            ? `${selectedList.product.title.slice(0, 35)}... CRO Playbook`
            : "Listing Optimization Playbook"
        );
      }
    } catch (err: any) {
      alert(err.message || "Failed to generate hypotheses with Gemini");
    } finally {
      setGeneratingWithAi(false);
    }
  };

  const handleSaveNewPlaybook = async () => {
    if (!createTitle.trim()) {
      alert("Please enter a title for the playbook.");
      return;
    }

    try {
      setSavingPlaybook(true);
      const res = await fetch("/api/playbooks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: createTitle,
          templateType: generatedHypotheses.length > 0 ? "ai_generated" : createTemplateType,
          listingId: createListingId || null,
          hypothesis: generatedHypotheses,
          notes: createNotes || executiveSummary,
          status: "active",
        }),
      });

      if (!res.ok) throw new Error("Failed to save playbook");
      setShowCreateModal(false);
      // Reset form
      setCreateTitle("");
      setCreateListingId("");
      setCreateNotes("");
      setGeneratedHypotheses([]);
      setExecutiveSummary("");
      await loadData();
    } catch (err: any) {
      alert(err.message || "Failed to save playbook");
    } finally {
      setSavingPlaybook(false);
    }
  };

  const handleStatusToggle = async (id: string, currentStatus: string) => {
    const newStatus = currentStatus === "active" ? "completed" : "active";
    try {
      const res = await fetch(`/api/playbooks/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      if (res.ok) {
        setPlaybooks((prev) =>
          prev.map((p) => (p.id === id ? { ...p, status: newStatus } : p))
        );
      }
    } catch (err) {
      console.error("Failed to update status:", err);
    }
  };

  const handleDeletePlaybook = async (id: string) => {
    if (!confirm("Are you sure you want to delete this playbook?")) return;
    try {
      const res = await fetch(`/api/playbooks/${id}`, { method: "DELETE" });
      if (res.ok) {
        setPlaybooks((prev) => prev.filter((p) => p.id !== id));
      }
    } catch (err) {
      console.error("Failed to delete playbook:", err);
    }
  };

  const filteredPlaybooks = playbooks.filter((p) => {
    if (filter === "all") return true;
    return p.status === filter;
  });

  return (
    <div className="space-y-6 max-w-5xl mx-auto p-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight">Playbooks</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Formulate testable hypotheses, A/B experiments, and creative frameworks for listings.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowTemplatesModal(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl border border-border bg-card hover:bg-surface text-foreground text-xs font-semibold shadow-xs transition-colors"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-primary" />
            <span>Playbook Templates</span>
          </button>
          <button
            onClick={() => {
              setShowCreateModal(true);
              setGeneratedHypotheses([]);
              setExecutiveSummary("");
            }}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold shadow-xs transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Playbook</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      {playbooks.length > 0 && (
        <div className="flex items-center gap-2 border-b border-border pb-2">
          {["all", "active", "completed"].map((tab) => (
            <button
              key={tab}
              onClick={() => setFilter(tab)}
              className={cn(
                "px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors",
                filter === tab
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              {tab === "all" ? `All Playbooks (${playbooks.length})` : tab}
            </button>
          ))}
        </div>
      )}

      {/* Loading state */}
      {loading ? (
        <div className="flex h-64 items-center justify-center">
          <Loader2 className="w-8 h-8 animate-spin text-primary" />
        </div>
      ) : playbooks.length === 0 ? (
        /* Empty State */
        <div className="bg-card rounded-3xl border border-border shadow-xs p-12 text-center mt-6">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mx-auto mb-4 border border-primary/20">
            <BookOpen className="w-8 h-8" />
          </div>
          <h2 className="text-lg font-bold text-foreground">No Playbooks Yet</h2>
          <p className="text-sm text-muted-foreground max-w-md mx-auto mt-2 leading-relaxed">
            Start from a playbook template or create custom conversion hypotheses (e.g., Main image CTR test, Benefit order test, Lifestyle vs Infographic).
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={() => setShowTemplatesModal(true)}
              className="flex items-center gap-2 px-5 py-2.5 rounded-full border border-border bg-card hover:bg-surface text-foreground text-xs font-semibold transition-all shadow-xs"
            >
              <FileSpreadsheet className="w-4 h-4 text-primary" />
              <span>Playbook Templates</span>
            </button>
            <button
              onClick={() => setShowCreateModal(true)}
              className="flex items-center gap-2 px-6 py-2.5 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold transition-all shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>New Playbook</span>
            </button>
          </div>
        </div>
      ) : (
        /* Playbook Cards */
        <div className="space-y-4">
          {filteredPlaybooks.map((pb) => {
            const isExpanded = expandedId === pb.id;
            const hypotheses = pb.hypotheses || [];

            return (
              <div
                key={pb.id}
                className="bg-card rounded-2xl border border-border shadow-xs overflow-hidden transition-all hover:border-primary/40"
              >
                <div className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-foreground">{pb.title}</h3>
                      <span
                        className={cn(
                          "px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider",
                          pb.status === "active"
                            ? "bg-primary/15 text-primary border border-primary/30"
                            : "bg-muted text-muted-foreground"
                        )}
                      >
                        {pb.status}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-surface text-muted-foreground text-[10px] font-medium border border-border">
                        {pb.templateType.replace(/_/g, " ")}
                      </span>
                    </div>

                    {pb.listing && (
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <span>Target Listing:</span>
                        <Link
                          href={`/listings/${pb.listing.id}`}
                          className="font-medium text-foreground hover:text-primary transition-colors flex items-center gap-1"
                        >
                          <span className="truncate max-w-[280px]">
                            {pb.listing.productTitle}
                          </span>
                          <ExternalLink className="w-3 h-3 text-muted-foreground" />
                        </Link>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-muted text-muted-foreground">
                          {pb.listing.platform.toUpperCase()}
                        </span>
                      </div>
                    )}

                    {pb.notes && (
                      <p className="text-xs text-muted-foreground italic line-clamp-1">
                        {pb.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 self-end md:self-center">
                    <button
                      onClick={() => handleStatusToggle(pb.id, pb.status)}
                      className={cn(
                        "px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors flex items-center gap-1.5 border border-border",
                        pb.status === "active"
                          ? "hover:bg-muted text-muted-foreground"
                          : "bg-surface hover:bg-surface/80 text-foreground"
                      )}
                      title="Toggle active / completed status"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-primary" />
                      <span>{pb.status === "active" ? "Mark Done" : "Reopen"}</span>
                    </button>

                    <button
                      onClick={() => setExpandedId(isExpanded ? null : pb.id)}
                      className="px-3 py-1.5 rounded-xl border border-border bg-surface hover:bg-surface/80 text-foreground text-xs font-semibold flex items-center gap-1 transition-colors"
                    >
                      <span>{hypotheses.length} Hypotheses</span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>

                    <button
                      onClick={() => handleDeletePlaybook(pb.id)}
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                      title="Delete Playbook"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Expanded Hypotheses Breakdown */}
                {isExpanded && (
                  <div className="border-t border-border bg-surface/50 p-5 space-y-3">
                    <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
                      <span>Testable Conversion Hypotheses (Prompt 6.12 Framework)</span>
                      <span>{hypotheses.length} Experiments Configured</span>
                    </div>

                    <div className="grid grid-cols-1 gap-3">
                      {hypotheses.map((hyp, i) => (
                        <div
                          key={hyp.id || i}
                          className="bg-card rounded-xl border border-border p-4 space-y-2 shadow-xs"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-2">
                              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary/10 text-primary text-[10px] font-bold">
                                {i + 1}
                              </span>
                              <h4 className="text-xs font-bold text-foreground">
                                {hyp.title}
                              </h4>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <span
                                className={cn(
                                  "px-2 py-0.5 rounded text-[10px] font-bold uppercase",
                                  hyp.metric === "CTR"
                                    ? "bg-blue-500/10 text-blue-500 border border-blue-500/20"
                                    : "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20"
                                )}
                              >
                                {hyp.metric} Target
                              </span>
                              <span className="px-2 py-0.5 rounded bg-surface border border-border text-muted-foreground text-[10px] font-medium">
                                {hyp.test_platform}
                              </span>
                            </div>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1 text-xs">
                            <div className="rounded-lg bg-surface/80 p-2.5 border border-border/60">
                              <span className="font-semibold text-foreground block text-[11px] mb-0.5">
                                What to change (One variable):
                              </span>
                              <p className="text-muted-foreground leading-relaxed">
                                {hyp.variable_to_change}
                              </p>
                            </div>
                            <div className="rounded-lg bg-surface/80 p-2.5 border border-border/60">
                              <span className="font-semibold text-foreground block text-[11px] mb-0.5">
                                Why it should work (Grounded finding):
                              </span>
                              <p className="text-muted-foreground leading-relaxed">
                                {hyp.rationale}
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border/40 text-[11px] text-muted-foreground">
                            <div>
                              <span className="font-semibold text-foreground">Keep Criteria: </span>
                              <span>{hyp.keep_criteria}</span>
                            </div>
                            {hyp.suggested_duration && (
                              <div className="flex items-center gap-1">
                                <Clock className="w-3 h-3 text-muted-foreground" />
                                <span>{hyp.suggested_duration}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Templates Modal */}
      {showTemplatesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-card border border-border rounded-3xl max-w-3xl w-full p-6 shadow-2xl space-y-6 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <div>
                <h2 className="text-lg font-bold text-foreground">Playbook Templates</h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Pre-configured conversion optimization frameworks ready for Amazon Manage Your Experiments.
                </p>
              </div>
              <button
                onClick={() => setShowTemplatesModal(false)}
                className="p-1 rounded-lg text-muted-foreground hover:bg-muted transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4">
              {templates.map((tmpl) => (
                <div
                  key={tmpl.id}
                  className="bg-surface rounded-2xl border border-border p-5 space-y-4 hover:border-primary/40 transition-all"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-foreground">{tmpl.title}</h3>
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-primary/15 text-primary border border-primary/20 uppercase">
                          {tmpl.targetMetric}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-1">{tmpl.description}</p>
                    </div>

                    <button
                      onClick={() => handleUseTemplate(tmpl)}
                      disabled={savingPlaybook}
                      className="px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold transition-colors shrink-0 flex items-center gap-1.5"
                    >
                      {savingPlaybook ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Check className="w-3.5 h-3.5" />
                      )}
                      <span>Use Template</span>
                    </button>
                  </div>

                  <div className="space-y-1.5 border-t border-border/60 pt-3">
                    <span className="text-[11px] font-semibold text-muted-foreground block">
                      Includes 5 Systematic Hypotheses:
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {tmpl.hypotheses.map((h, i) => (
                        <div
                          key={h.id || i}
                          className="text-[11px] bg-card p-2 rounded-lg border border-border/40 text-foreground"
                        >
                          <span className="font-bold text-primary mr-1">{i + 1}.</span>
                          <span>{h.title}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end pt-2 border-t border-border">
              <button
                onClick={() => setShowTemplatesModal(false)}
                className="px-4 py-2 rounded-xl border border-border text-xs font-semibold text-foreground hover:bg-muted"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* New Playbook Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-card border border-border rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border pb-4">
              <div>
                <h2 className="text-lg font-bold text-foreground">Create Playbook</h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Propose testable hypotheses from a listing via Prompt 6.12 or create a custom test set.
                </p>
              </div>
              <button
                onClick={() => setShowCreateModal(false)}
                className="p-1 rounded-lg text-muted-foreground hover:bg-muted transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              {/* Select Listing */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">
                  Target Listing (Optional)
                </label>
                <select
                  value={createListingId}
                  onChange={(e) => setCreateListingId(e.target.value)}
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                >
                  <option value="">-- Select a listing --</option>
                  {listings.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.product?.title || "Listing"} ({l.platform.toUpperCase()} • {l.marketplace})
                    </option>
                  ))}
                </select>
                <p className="text-[11px] text-muted-foreground">
                  Select a listing to ground hypotheses in its actual copy, strategy, and customer objections.
                </p>
              </div>

              {/* Generate with AI button */}
              {createListingId && (
                <div className="rounded-2xl border border-primary/20 bg-primary/5 p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div className="space-y-0.5">
                    <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-primary" />
                      Generate 5 Hypotheses with Gemini (Prompt 6.12)
                    </span>
                    <p className="text-[11px] text-muted-foreground">
                      Proposes 5 variables to test, grounded rationales, target metrics (CTR/CVR), and keep criteria.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleGenerateHypotheses}
                    disabled={generatingWithAi}
                    className="px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold transition-colors shrink-0 flex items-center gap-1.5 shadow-xs"
                  >
                    {generatingWithAi ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Analyzing...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Generate</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* Title Input */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Playbook Title</label>
                <input
                  type="text"
                  value={createTitle}
                  onChange={(e) => setCreateTitle(e.target.value)}
                  placeholder="e.g. Q4 Main Image CTR & Objection Order Test"
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>

              {/* Hypotheses Preview */}
              {generatedHypotheses.length > 0 && (
                <div className="space-y-2 border-t border-border pt-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-foreground">
                      Generated Hypotheses ({generatedHypotheses.length})
                    </span>
                    <span className="text-[10px] text-muted-foreground">
                      Prompt 6.12 Verified
                    </span>
                  </div>

                  {executiveSummary && (
                    <div className="p-2.5 rounded-xl bg-surface border border-border text-xs text-muted-foreground italic">
                      "{executiveSummary}"
                    </div>
                  )}

                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {generatedHypotheses.map((h, i) => (
                      <div
                        key={h.id || i}
                        className="p-3 rounded-xl bg-surface border border-border space-y-1 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-foreground">
                            {i + 1}. {h.title}
                          </span>
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-primary/10 text-primary uppercase">
                            {h.metric}
                          </span>
                        </div>
                        <p className="text-muted-foreground text-[11px]">
                          <span className="font-medium text-foreground">Variable: </span>
                          {h.variable_to_change}
                        </p>
                        <p className="text-muted-foreground text-[11px]">
                          <span className="font-medium text-foreground">Keep if: </span>
                          {h.keep_criteria}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Notes */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-foreground">Notes / Scope</label>
                <textarea
                  value={createNotes}
                  onChange={(e) => setCreateNotes(e.target.value)}
                  rows={2}
                  placeholder="Optional internal test notes or instructions..."
                  className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-border">
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 rounded-xl border border-border text-xs font-semibold text-foreground hover:bg-muted"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveNewPlaybook}
                disabled={savingPlaybook || !createTitle.trim()}
                className="px-5 py-2 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold transition-colors disabled:opacity-50 flex items-center gap-1.5"
              >
                {savingPlaybook && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Save Playbook</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
