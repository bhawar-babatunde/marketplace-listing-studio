"use client";

import React, { useState } from "react";
import { Sparkles, X, Loader2, Wand2, History, Check } from "lucide-react";

interface SpotEditModalProps {
  isOpen: boolean;
  onClose: () => void;
  assetId: string;
  currentImagePath?: string;
  currentVersion: number;
  onSpotEditComplete: (newAsset: any) => void;
}

const EXAMPLE_PROMPTS = [
  "Change the nozzle material to polished brass",
  "Remove the water droplets on the surface",
  "Make the background a warm rustic wooden workbench",
  "Add a soft warm sunbeam backlight",
  "Adjust the color of the pump trigger to high-visibility orange",
];

export function SpotEditModal({
  isOpen,
  onClose,
  assetId,
  currentImagePath,
  currentVersion,
  onSpotEditComplete,
}: SpotEditModalProps) {
  const [singleChange, setSingleChange] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!singleChange.trim()) return;

    try {
      setLoading(true);
      setError(null);

      const res = await fetch("/api/editor/spot-edit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assetId,
          singleChange: singleChange.trim(),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to execute spot edit.");
      }

      onSpotEditComplete(data.asset);
      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to generate spot edit");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-lg rounded-2xl bg-card shadow-2xl border border-border overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border bg-surface/50">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary/10 text-primary">
              <Wand2 className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-foreground">Spot Edit (AI Single Change)</h3>
              <p className="text-[11px] text-muted-foreground">
                Current: Version {currentVersion} • Creates Version {currentVersion + 1}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={loading}
            className="p-1 rounded-lg text-muted-foreground hover:text-muted-foreground hover:bg-surface transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
              {error}
            </div>
          )}

          {/* Current Image Preview */}
          {currentImagePath && (
            <div className="flex items-center gap-3 p-3 bg-surface rounded-xl border border-border">
              <img
                src={currentImagePath}
                alt="Base Image"
                className="h-16 w-16 rounded-lg object-contain image-review-backdrop bg-neutral-backdrop border border-neutral-backdrop-border"
              />
              <div className="text-xs">
                <span className="font-semibold text-foreground block">Base Reference Image</span>
                <span className="text-[11px] text-muted-foreground">
                  AI will keep all elements pixel-identical and apply ONLY your specified modification.
                </span>
              </div>
            </div>
          )}

          {/* Prompt 6.10 Input */}
          <div>
            <label className="block text-xs font-bold text-foreground mb-1.5">
              Describe the ONE single change to apply:
            </label>
            <textarea
              rows={3}
              value={singleChange}
              onChange={(e) => setSingleChange(e.target.value)}
              disabled={loading}
              placeholder="e.g. Change the nozzle color to brass, or remove the background water droplets..."
              className="w-full rounded-xl border border-border p-3 text-xs text-foreground focus:border-primary focus:outline-none resize-none"
              required
            />
          </div>

          {/* Prompt Ideas */}
          <div>
            <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-1.5">
              Example ideas:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {EXAMPLE_PROMPTS.map((ex, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setSingleChange(ex)}
                  className="text-[11px] text-muted-foreground bg-surface hover:bg-primary/10 hover:text-primary border border-border hover:border-orange-200 px-2.5 py-1 rounded-full transition-colors text-left"
                >
                  {ex}
                </button>
              ))}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 text-xs font-semibold text-muted-foreground hover:bg-surface rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading || !singleChange.trim()}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-primary hover:bg-primary/90 rounded-xl shadow-xs transition-all disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Applying Spot Edit...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Generate New Version (v{currentVersion + 1})</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
