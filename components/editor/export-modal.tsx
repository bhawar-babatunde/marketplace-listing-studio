"use client";

import React from "react";
import { Download, X, CheckCircle2, Image as ImageIcon, ExternalLink } from "lucide-react";

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  exportResult: {
    url2000: string;
    url1000: string;
    filename2000: string;
    filename1000: string;
  } | null;
}

export function ExportModal({ isOpen, onClose, exportResult }: ExportModalProps) {
  if (!isOpen || !exportResult) return null;

  const triggerDownload = (url: string, filename: string) => {
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-xl rounded-2xl bg-card shadow-2xl border border-border overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border bg-surface/50">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600">
              <CheckCircle2 className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-foreground">Export Complete</h3>
              <p className="text-[11px] text-muted-foreground">
                Generated 2000×2000 Master PNG and 1000×1000 Standard Copy
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-muted-foreground hover:text-muted-foreground hover:bg-surface transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {/* Image Preview */}
          <div className="flex justify-center image-review-backdrop bg-neutral-backdrop rounded-2xl p-4 border border-neutral-backdrop-border">
            <img
              src={exportResult.url1000}
              alt="Export Preview"
              className="max-h-64 object-contain rounded-xl shadow-md border border-border"
            />
          </div>

          {/* Download Options */}
          <div className="grid grid-cols-2 gap-4">
            {/* 2000x2000 Master */}
            <div className="p-4 rounded-xl border border-border bg-card shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-foreground text-sm">2000 × 2000 px</span>
                <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-bold">
                  Master
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Full-resolution zoom asset meeting Amazon high-definition requirements.
              </p>
              <button
                onClick={() => triggerDownload(exportResult.url2000, exportResult.filename2000)}
                className="w-full mt-2 inline-flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary/90 transition-colors shadow-xs"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download (2000px)</span>
              </button>
            </div>

            {/* 1000x1000 Copy */}
            <div className="p-4 rounded-xl border border-border bg-card shadow-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-foreground text-sm">1000 × 1000 px</span>
                <span className="px-2 py-0.5 rounded-full bg-surface text-muted-foreground text-[10px] font-bold">
                  Standard
                </span>
              </div>
              <p className="text-[11px] text-muted-foreground">
                Optimized copy for fast web catalog loading and mobile previews.
              </p>
              <button
                onClick={() => triggerDownload(exportResult.url1000, exportResult.filename1000)}
                className="w-full mt-2 inline-flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary/90 transition-colors shadow-xs"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download (1000px)</span>
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-border bg-surface/50 flex items-center justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted rounded-xl transition-colors"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
