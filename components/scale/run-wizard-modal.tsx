"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  RefreshCw,
  Languages,
  Copy,
  Eye,
  Plus,
  Trash2,
  Sparkles,
  Layers,
  Loader2,
  DollarSign,
  AlertCircle,
  HelpCircle,
  UploadCloud,
} from "lucide-react";
import { FileDropzone } from "@/components/ui/file-dropzone";
import { ScaleToolType, ScaleTargetInput } from "@/types/scale";
import { cn } from "@/lib/utils";

interface RunWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTool?: ScaleToolType;
  initialMasterListingId?: string;
  onRunStarted: (runId: string) => void;
}

const TOOLS_CONFIG: Array<{
  id: ScaleToolType;
  title: string;
  desc: string;
  icon: any;
  color: string;
}> = [
  {
    id: "variant",
    title: "Variant",
    desc: "Swap color, size, pack, or flavor while keeping master layout and brand style intact.",
    icon: RefreshCw,
    color: "from-blue-500 to-cyan-500",
  },
  {
    id: "translate",
    title: "Translate",
    desc: "Adapt listing copy and on-image text for a new marketplace language and units.",
    icon: Languages,
    color: "from-indigo-500 to-purple-500",
  },
  {
    id: "different_product",
    title: "Different Product",
    desc: "Keep brand look and story structure, but rewrite copy from the new product's facts.",
    icon: Copy,
    color: "from-emerald-500 to-teal-500",
  },
  {
    id: "steal_the_look",
    title: "Steal the Look",
    desc: "Extract visual style only (palette, type feel, composition) without copying proprietary logos.",
    icon: Eye,
    color: "from-orange-500 to-amber-500",
  },
];

const COMMON_LANGUAGES = [
  { code: "es", name: "Spanish", marketplace: "ES" },
  { code: "de", name: "German", marketplace: "DE" },
  { code: "fr", name: "French", marketplace: "FR" },
  { code: "it", name: "Italian", marketplace: "IT" },
  { code: "ja", name: "Japanese", marketplace: "JP" },
  { code: "hi", name: "Hindi", marketplace: "IN" },
  { code: "en", name: "English (UK)", marketplace: "UK" },
  { code: "pt", name: "Portuguese", marketplace: "BR" },
];

export function RunWizardModal({
  isOpen,
  onClose,
  initialTool = "variant",
  initialMasterListingId,
  onRunStarted,
}: RunWizardModalProps) {
  const [selectedTool, setSelectedTool] = useState<ScaleToolType>(initialTool);
  const [listings, setListings] = useState<any[]>([]);
  const [loadingListings, setLoadingListings] = useState(false);
  const [masterListingId, setMasterListingId] = useState<string>(initialMasterListingId || "");
  const [extraInstructions, setExtraInstructions] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Targets state (supports batch: multiple variants or products)
  const [targets, setTargets] = useState<ScaleTargetInput[]>([
    {
      variantDetail: "",
      language: "Spanish",
      marketplace: "ES",
      adaptUnits: true,
      targetProductTitle: "",
      targetPhotos: [],
      referencePhotos: [],
    },
  ]);

  useEffect(() => {
    setSelectedTool(initialTool);
  }, [initialTool]);

  useEffect(() => {
    if (initialMasterListingId) {
      setMasterListingId(initialMasterListingId);
    }
  }, [initialMasterListingId]);

  // Load available master listings
  useEffect(() => {
    if (!isOpen) return;
    const fetchListings = async () => {
      try {
        setLoadingListings(true);
        const res = await fetch("/api/listings");
        if (res.ok) {
          const data = await res.json();
          setListings(data);
          if (data.length > 0 && !masterListingId) {
            setMasterListingId(data[0].id);
          }
        }
      } catch (err) {
        console.error("Failed to load listings:", err);
      } finally {
        setLoadingListings(false);
      }
    };
    fetchListings();
  }, [isOpen]);

  if (!isOpen) return null;

  const handleAddTarget = () => {
    setTargets((prev) => [
      ...prev,
      {
        variantDetail: "",
        language: "German",
        marketplace: "DE",
        adaptUnits: true,
        targetProductTitle: "",
        targetPhotos: [],
        referencePhotos: [],
      },
    ]);
  };

  const handleRemoveTarget = (index: number) => {
    if (targets.length <= 1) return;
    setTargets((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUpdateTarget = (index: number, updates: Partial<ScaleTargetInput>) => {
    setTargets((prev) =>
      prev.map((t, i) => (i === index ? { ...t, ...updates } : t))
    );
  };

  const handleUploadPhotos = async (index: number, files: File[], field: "targetPhotos" | "referencePhotos") => {
    if (files.length === 0) return;
    try {
      const uploadedUrls: string[] = [];
      for (const file of files) {
        const formData = new FormData();
        formData.append("file", file);
        const res = await fetch("/api/upload", { method: "POST", body: formData });
        if (res.ok) {
          const data = await res.json();
          uploadedUrls.push(data.url);
        }
      }
      handleUpdateTarget(index, { [field]: uploadedUrls });
    } catch (err: any) {
      alert("Failed to upload photos: " + err.message);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!masterListingId) {
      setError("Please select a master listing.");
      return;
    }

    try {
      setSubmitting(true);
      setError(null);

      const res = await fetch("/api/scale/runs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tool: selectedTool,
          masterListingId,
          targets,
          extraInstructions: extraInstructions.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to start run");
      }

      onRunStarted(data.runId);
      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to start run");
    } finally {
      setSubmitting(false);
    }
  };

  const estimatedCost = (targets.length * 0.15).toFixed(2);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-3xl rounded-3xl bg-card shadow-2xl border border-border overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-border bg-surface/50">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-light text-primary border border-primary/20 shadow-xs">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-foreground">Start a Scale Run</h3>
              <p className="text-xs text-muted-foreground">
                Reinterpret master creative across variants, languages, or new catalog items
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-xl text-muted-foreground hover:text-muted-foreground hover:bg-surface transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-6 overflow-y-auto flex-1">
          {error && (
            <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {/* 1. Select Scale Tool Mode */}
          <div>
            <label className="text-xs font-bold text-foreground uppercase tracking-wider block mb-2.5">
              1. Choose Scale Mode (Prompt 6.11)
            </label>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {TOOLS_CONFIG.map((tool) => {
                const Icon = tool.icon;
                const isSelected = selectedTool === tool.id;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => setSelectedTool(tool.id)}
                    className={cn(
                      "p-3 rounded-2xl border text-left transition-all flex flex-col justify-between h-28",
                      isSelected
                        ? "border-primary bg-primary/5 shadow-xs ring-2 ring-primary/20"
                        : "border-border hover:border-border/80 bg-card"
                    )}
                  >
                    <div
                      className={cn(
                        "h-7 w-7 rounded-lg flex items-center justify-center border transition-colors",
                        isSelected ? "bg-primary text-primary-foreground border-primary" : "bg-primary-light text-primary border-primary/20"
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <h4 className="font-bold text-xs text-foreground">{tool.title}</h4>
                      <p className="text-[10px] text-muted-foreground line-clamp-2 mt-0.5">{tool.desc}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. Choose Master Listing */}
          <div>
            <label className="text-xs font-bold text-foreground uppercase tracking-wider block mb-1.5">
              2. Select Master Listing
            </label>
            {loadingListings ? (
              <div className="p-4 text-center text-xs text-muted-foreground border rounded-xl">
                Loading listings...
              </div>
            ) : listings.length === 0 ? (
              <div className="p-4 text-center text-xs text-amber-700 bg-amber-50 rounded-xl border border-amber-200">
                No listings found. Please generate at least one listing before running Scale.
              </div>
            ) : (
              <select
                value={masterListingId}
                onChange={(e) => setMasterListingId(e.target.value)}
                className="w-full rounded-xl border border-border p-2.5 text-xs text-foreground bg-card font-medium focus:border-primary focus:outline-none"
                required
              >
                {listings.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.product?.title || `Listing ${l.id.slice(0, 8)}`} • {l.platform.toUpperCase()} ({l.marketplace})
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* 3. Configure Targets (Batch Support) */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-xs font-bold text-foreground uppercase tracking-wider">
                3. Configure Target(s) ({targets.length} {targets.length === 1 ? "Target" : "Batch Targets"})
              </label>
              <button
                type="button"
                onClick={handleAddTarget}
                className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:underline"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Another Target (Batch)</span>
              </button>
            </div>

            <div className="space-y-4">
              {targets.map((target, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-border bg-surface/60 p-4 space-y-4 relative"
                >
                  <div className="flex items-center justify-between border-b border-border/60 pb-2">
                    <span className="text-xs font-bold text-foreground">
                      Target #{idx + 1}
                    </span>
                    {targets.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveTarget(idx)}
                        className="text-muted-foreground hover:text-red-600 transition-colors"
                        title="Remove target"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Mode: VARIANT */}
                  {selectedTool === "variant" && (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-semibold text-foreground mb-1">
                          Variant Attributes / Details:
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Color: Matte Charcoal Black, Capacity: 3 Liters, Pack of 2"
                          value={target.variantDetail || ""}
                          onChange={(e) =>
                            handleUpdateTarget(idx, { variantDetail: e.target.value })
                          }
                          className="w-full rounded-xl border border-border p-2.5 text-xs bg-card focus:border-primary focus:outline-none"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-muted-foreground mb-1">
                          Upload Variant Photos (Optional):
                        </label>
                        <FileDropzone
                          accept="image/png, image/jpeg, image/webp"
                          maxFiles={3}
                          maxSizeMb={10}
                          multiple
                          onFilesChange={(files) => handleUploadPhotos(idx, files, "targetPhotos")}
                          label="Drop variant photos here"
                          className="py-2.5"
                        />
                      </div>
                    </div>
                  )}

                  {/* Mode: TRANSLATE */}
                  {selectedTool === "translate" && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-foreground mb-1">
                          Target Language:
                        </label>
                        <select
                          value={target.language || "Spanish"}
                          onChange={(e) => {
                            const found = COMMON_LANGUAGES.find((l) => l.name === e.target.value);
                            handleUpdateTarget(idx, {
                              language: e.target.value,
                              marketplace: found ? found.marketplace : target.marketplace,
                            });
                          }}
                          className="w-full rounded-xl border border-border p-2.5 text-xs bg-card focus:border-primary focus:outline-none"
                        >
                          {COMMON_LANGUAGES.map((lang) => (
                            <option key={lang.code} value={lang.name}>
                              {lang.name} ({lang.marketplace})
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-foreground mb-1">
                          Target Marketplace:
                        </label>
                        <input
                          type="text"
                          value={target.marketplace || "ES"}
                          onChange={(e) =>
                            handleUpdateTarget(idx, { marketplace: e.target.value })
                          }
                          className="w-full rounded-xl border border-border p-2.5 text-xs bg-card focus:border-primary focus:outline-none uppercase font-mono"
                          placeholder="e.g. ES, DE, JP, UK"
                          required
                        />
                      </div>

                      <div className="md:col-span-2">
                        <label className="flex items-center gap-2 cursor-pointer text-xs text-foreground">
                          <input
                            type="checkbox"
                            checked={target.adaptUnits ?? true}
                            onChange={(e) =>
                              handleUpdateTarget(idx, { adaptUnits: e.target.checked })
                            }
                            className="rounded text-primary focus:ring-primary"
                          />
                          <span>Adapt measurement units & idioms automatically (e.g. liters to fl oz)</span>
                        </label>
                      </div>
                    </div>
                  )}

                  {/* Mode: DIFFERENT PRODUCT */}
                  {selectedTool === "different_product" && (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-semibold text-foreground mb-1">
                          New Product Title:
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Heavy Duty Bypass Pruning Shears"
                          value={target.targetProductTitle || ""}
                          onChange={(e) =>
                            handleUpdateTarget(idx, { targetProductTitle: e.target.value })
                          }
                          className="w-full rounded-xl border border-border p-2.5 text-xs bg-card focus:border-primary focus:outline-none"
                          required
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-foreground mb-1">
                          Upload New Product Photos:
                        </label>
                        <FileDropzone
                          accept="image/png, image/jpeg, image/webp"
                          maxFiles={5}
                          maxSizeMb={10}
                          multiple
                          onFilesChange={(files) => handleUploadPhotos(idx, files, "targetPhotos")}
                          label="Drop photos of the new product"
                          className="py-2.5"
                        />
                      </div>
                    </div>
                  )}

                  {/* Mode: STEAL THE LOOK */}
                  {selectedTool === "steal_the_look" && (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-semibold text-foreground mb-1">
                          Upload Reference / Inspiration Images:
                        </label>
                        <p className="text-[11px] text-muted-foreground mb-2">
                          AI will extract palette, composition, and visual rhythm only. It will NEVER copy logos or proprietary trademarks.
                        </p>
                        <FileDropzone
                          accept="image/png, image/jpeg, image/webp"
                          maxFiles={3}
                          maxSizeMb={10}
                          multiple
                          onFilesChange={(files) => handleUploadPhotos(idx, files, "referencePhotos")}
                          label="Drop competitor or inspiration style images"
                          className="py-2.5"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-foreground mb-1">
                          Target Product Title:
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. Nordic Minimalist Coffee Mug"
                          value={target.targetProductTitle || ""}
                          onChange={(e) =>
                            handleUpdateTarget(idx, { targetProductTitle: e.target.value })
                          }
                          className="w-full rounded-xl border border-border p-2.5 text-xs bg-card focus:border-primary focus:outline-none"
                        />
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* 4. Extra Instructions */}
          <div>
            <label className="text-xs font-bold text-foreground uppercase tracking-wider block mb-1.5">
              4. Optional Extra Creative Instructions
            </label>
            <textarea
              rows={2}
              placeholder="e.g. Emphasize outdoor weather durability, maintain high-contrast dark theme..."
              value={extraInstructions}
              onChange={(e) => setExtraInstructions(e.target.value)}
              className="w-full rounded-xl border border-border p-2.5 text-xs bg-card focus:border-primary focus:outline-none resize-none"
            />
          </div>

          {/* Budget & Cost Cap Info */}
          <div className="flex items-center justify-between p-3.5 bg-surface rounded-2xl border border-border text-xs text-muted-foreground">
            <div className="flex items-center gap-2">
              <DollarSign className="h-4 w-4 text-primary" />
              <span>
                Estimated Run Cost: <strong>${estimatedCost}</strong> ({targets.length} target{targets.length > 1 ? "s" : ""})
              </span>
            </div>
            <span className="text-[11px] text-muted-foreground">
              Concurrency: 2 • Budget Cap: $5.00
            </span>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2.5 text-xs font-semibold text-muted-foreground hover:bg-surface rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || !masterListingId}
              className="inline-flex items-center gap-2 px-6 py-2.5 text-xs font-bold text-white bg-primary hover:bg-primary/90 rounded-xl shadow-xs transition-all disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Enqueuing Batch Run...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Start Scale Run</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
