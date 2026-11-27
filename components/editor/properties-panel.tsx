"use client";

import React from "react";
import {
  AlignLeft,
  AlignCenter,
  AlignRight,
  Bold,
  Italic,
  Scissors,
  Loader2,
  FlipHorizontal,
  FlipVertical,
  Sliders,
  Type,
  Image as ImageIcon,
  Sparkles,
  Move,
  RotateCw,
} from "lucide-react";
import { EditorLayer, BrandProfileContext } from "./types";
import { cn } from "@/lib/utils";

interface PropertiesPanelProps {
  selectedLayer: EditorLayer | null;
  brandProfile: BrandProfileContext | null;
  onUpdateLayer: (id: string, updates: Partial<EditorLayer>) => void;
  onAlign: (alignment: "left" | "center" | "right" | "top" | "middle" | "bottom") => void;
  onRemoveBackground: (layer: EditorLayer) => void;
  isCutoutLoading: boolean;
  canvasWidth?: number;
  canvasHeight?: number;
}

const COMMON_FONTS = [
  "Inter",
  "Roboto",
  "Montserrat",
  "Open Sans",
  "Poppins",
  "Lato",
  "Oswald",
  "Playfair Display",
  "Helvetica",
  "Arial",
  "Georgia",
];

export function PropertiesPanel({
  selectedLayer,
  brandProfile,
  onUpdateLayer,
  onAlign,
  onRemoveBackground,
  isCutoutLoading,
  canvasWidth = 2000,
  canvasHeight = 2000,
}: PropertiesPanelProps) {
  const brandFonts: string[] = brandProfile?.fonts
    ? Array.isArray(brandProfile.fonts)
      ? brandProfile.fonts
      : [brandProfile.fonts.heading, brandProfile.fonts.body].filter(Boolean)
    : [];

  if (!selectedLayer) {
    return (
      <div className="w-80 bg-card border-l border-border p-6 flex flex-col h-full text-xs text-muted-foreground overflow-y-auto">
        <div className="flex items-center gap-2 pb-3 border-b border-border">
          <Sliders className="h-4 w-4 text-muted-foreground" />
          <span className="font-bold text-foreground uppercase tracking-wider">Canvas Info</span>
        </div>

        <div className="mt-4 space-y-4">
          <div className="bg-surface rounded-xl p-3 border border-border">
            <span className="text-[11px] font-semibold text-muted-foreground block uppercase">Canvas Size</span>
            <span className="font-mono font-medium text-foreground text-sm mt-0.5 block">
              {canvasWidth} × {canvasHeight} px (Square 1:1)
            </span>
          </div>

          {/* Brand Palette Quick View */}
          {brandProfile && (
            <div>
              <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block mb-2">
                Brand: {brandProfile.name || "Default Brand"}
              </span>

              {brandProfile.colors && brandProfile.colors.length > 0 && (
                <div className="space-y-1.5">
                  <span className="text-[10px] text-muted-foreground">Palette Swatches:</span>
                  <div className="flex flex-wrap gap-2">
                    {brandProfile.colors.map((c, idx) => (
                      <div
                        key={idx}
                        className="h-7 w-7 rounded-lg border border-black/10 shadow-sm cursor-pointer"
                        style={{ backgroundColor: c }}
                        title={c}
                      />
                    ))}
                  </div>
                </div>
              )}

              {brandFonts.length > 0 && (
                <div className="mt-3">
                  <span className="text-[10px] text-muted-foreground">Brand Fonts:</span>
                  <div className="flex flex-wrap gap-1.5 mt-1">
                    {brandFonts.map((f, idx) => (
                      <span
                        key={idx}
                        className="bg-primary/10 text-primary border border-primary/20 px-2 py-0.5 rounded-md font-medium text-[11px]"
                      >
                        {f}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="p-4 rounded-xl border border-dashed border-border bg-surface/50 text-center text-muted-foreground">
            Select any layer on the canvas or from the layers panel to customize its properties.
          </div>
        </div>
      </div>
    );
  }

  // Combine brand fonts with standard fonts
  const availableFonts = Array.from(
    new Set([...brandFonts, ...COMMON_FONTS])
  );

  return (
    <div className="w-80 bg-card border-l border-border flex flex-col h-full overflow-y-auto p-4 space-y-5 text-xs text-foreground">
      {/* Header: Layer Type & Name */}
      <div className="flex items-center justify-between pb-3 border-b border-border">
        <div className="flex items-center gap-2">
          {selectedLayer.type === "text" ? (
            <Type className="h-4 w-4 text-purple-600" />
          ) : (
            <ImageIcon className="h-4 w-4 text-blue-600" />
          )}
          <span className="font-bold text-foreground truncate max-w-[170px]">
            {selectedLayer.name}
          </span>
        </div>
        {selectedLayer.isLocked && (
          <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-600 text-[10px] font-semibold border border-amber-200">
            Locked
          </span>
        )}
      </div>

      {/* Alignment Toolbar */}
      <div>
        <span className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-2">
          Align on Canvas
        </span>
        <div className="grid grid-cols-6 gap-1 bg-surface p-1.5 rounded-xl border border-border">
          <button
            onClick={() => onAlign("left")}
            className="p-1.5 rounded hover:bg-card text-foreground flex justify-center shadow-xs transition-colors"
            title="Align Left"
          >
            <AlignLeft className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => onAlign("center")}
            className="p-1.5 rounded hover:bg-card text-foreground flex justify-center shadow-xs transition-colors"
            title="Align Center"
          >
            <AlignCenter className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => onAlign("right")}
            className="p-1.5 rounded hover:bg-card text-foreground flex justify-center shadow-xs transition-colors"
            title="Align Right"
          >
            <AlignRight className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={() => onAlign("top")}
            className="p-1.5 rounded hover:bg-card text-foreground flex justify-center shadow-xs transition-colors"
            title="Align Top"
          >
            <span className="text-[10px] font-bold">Top</span>
          </button>
          <button
            onClick={() => onAlign("middle")}
            className="p-1.5 rounded hover:bg-card text-foreground flex justify-center shadow-xs transition-colors"
            title="Align Middle"
          >
            <span className="text-[10px] font-bold">Mid</span>
          </button>
          <button
            onClick={() => onAlign("bottom")}
            className="p-1.5 rounded hover:bg-card text-foreground flex justify-center shadow-xs transition-colors"
            title="Align Bottom"
          >
            <span className="text-[10px] font-bold">Bot</span>
          </button>
        </div>
      </div>

      {/* --- TEXT LAYER PROPERTIES --- */}
      {selectedLayer.type === "text" && (
        <div className="space-y-4">
          {/* Text Content */}
          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">
              Text Content
            </label>
            <textarea
              rows={3}
              value={selectedLayer.text || ""}
              onChange={(e) => onUpdateLayer(selectedLayer.id, { text: e.target.value })}
              className="w-full rounded-xl border border-border p-2.5 text-xs text-foreground focus:border-primary focus:outline-none resize-none"
              placeholder="Enter text..."
            />
          </div>

          {/* Brand Fonts Selector */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                Font Family
              </label>
              {brandFonts[0] && (
                <button
                  onClick={() =>
                    onUpdateLayer(selectedLayer.id, { fontFamily: brandFonts[0] })
                  }
                  className="text-[10px] text-primary hover:underline font-semibold"
                >
                  Use Brand Font ({brandFonts[0]})
                </button>
              )}
            </div>
            <select
              value={selectedLayer.fontFamily || "Inter"}
              onChange={(e) => onUpdateLayer(selectedLayer.id, { fontFamily: e.target.value })}
              className="w-full rounded-xl border border-border p-2 text-xs text-foreground bg-card focus:border-primary focus:outline-none"
            >
              {availableFonts.map((font) => (
                <option key={font} value={font}>
                  {font} {brandFonts.includes(font) ? "★ (Brand)" : ""}
                </option>
              ))}
            </select>
          </div>

          {/* Size & Weight */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">
                Size ({selectedLayer.fontSize || 36}px)
              </label>
              <input
                type="range"
                min={16}
                max={160}
                value={selectedLayer.fontSize || 36}
                onChange={(e) =>
                  onUpdateLayer(selectedLayer.id, { fontSize: Number(e.target.value) })
                }
                className="w-full accent-primary"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">
                Weight & Style
              </label>
              <div className="flex gap-1">
                <button
                  onClick={() =>
                    onUpdateLayer(selectedLayer.id, {
                      fontWeight: selectedLayer.fontWeight === "bold" ? "normal" : "bold",
                    })
                  }
                  className={cn(
                    "flex-1 p-2 rounded-xl border flex items-center justify-center font-bold",
                    selectedLayer.fontWeight === "bold"
                      ? "bg-primary/10 border-orange-300 text-primary"
                      : "bg-card border-border text-muted-foreground hover:bg-surface"
                  )}
                  title="Toggle Bold"
                >
                  <Bold className="h-3.5 w-3.5" />
                </button>
                <button
                  onClick={() =>
                    onUpdateLayer(selectedLayer.id, {
                      fontStyle: selectedLayer.fontStyle === "italic" ? "normal" : "italic",
                    })
                  }
                  className={cn(
                    "flex-1 p-2 rounded-xl border flex items-center justify-center italic",
                    selectedLayer.fontStyle === "italic"
                      ? "bg-primary/10 border-orange-300 text-primary"
                      : "bg-card border-border text-muted-foreground hover:bg-surface"
                  )}
                  title="Toggle Italic"
                >
                  <Italic className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Brand Colors Swatches */}
          {brandProfile?.colors && brandProfile.colors.length > 0 && (
            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1.5">
                Brand Colors Quick-Apply
              </label>
              <div className="flex items-center gap-2">
                {brandProfile.colors.map((color, idx) => (
                  <button
                    key={idx}
                    onClick={() => onUpdateLayer(selectedLayer.id, { fill: color })}
                    className="h-7 w-7 rounded-lg border border-black/10 shadow-xs hover:scale-110 transition-transform"
                    style={{ backgroundColor: color }}
                    title={`Apply ${color} as text color`}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Text Color & Stroke Color */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">
                Fill Color
              </label>
              <div className="flex items-center gap-2 border border-border rounded-xl p-1.5 bg-card">
                <input
                  type="color"
                  value={selectedLayer.fill || "#FFFFFF"}
                  onChange={(e) => onUpdateLayer(selectedLayer.id, { fill: e.target.value })}
                  className="h-6 w-6 rounded border-0 cursor-pointer p-0"
                />
                <input
                  type="text"
                  value={selectedLayer.fill || "#FFFFFF"}
                  onChange={(e) => onUpdateLayer(selectedLayer.id, { fill: e.target.value })}
                  className="w-16 font-mono text-[11px] border-0 p-0 focus:outline-none uppercase"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">
                Outline / Stroke
              </label>
              <div className="flex items-center gap-2 border border-border rounded-xl p-1.5 bg-card">
                <input
                  type="color"
                  value={selectedLayer.stroke || "#000000"}
                  onChange={(e) =>
                    onUpdateLayer(selectedLayer.id, {
                      stroke: e.target.value,
                      strokeWidth: selectedLayer.strokeWidth || 2,
                    })
                  }
                  className="h-6 w-6 rounded border-0 cursor-pointer p-0"
                />
                <input
                  type="number"
                  min={0}
                  max={12}
                  value={selectedLayer.strokeWidth || 0}
                  onChange={(e) =>
                    onUpdateLayer(selectedLayer.id, { strokeWidth: Number(e.target.value) })
                  }
                  className="w-12 font-mono text-[11px] border-0 p-0 focus:outline-none"
                  placeholder="Width"
                />
              </div>
            </div>
          </div>

          {/* Background Pill / Callout Box */}
          <div className="p-3 bg-surface rounded-xl border border-border space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
                Background Pill / Badge
              </label>
              {selectedLayer.backgroundColor && (
                <button
                  onClick={() =>
                    onUpdateLayer(selectedLayer.id, {
                      backgroundColor: undefined,
                      padding: 0,
                    })
                  }
                  className="text-[10px] text-red-500 hover:underline"
                >
                  Clear Pill
                </button>
              )}
            </div>

            <div className="flex items-center gap-2">
              <input
                type="color"
                value={selectedLayer.backgroundColor || "#D65A31"}
                onChange={(e) =>
                  onUpdateLayer(selectedLayer.id, {
                    backgroundColor: e.target.value,
                    padding: selectedLayer.padding || 14,
                    borderRadius: selectedLayer.borderRadius || 12,
                  })
                }
                className="h-6 w-6 rounded border-0 cursor-pointer p-0"
              />
              <span className="text-[11px] text-muted-foreground">Pill Background Color</span>
            </div>
          </div>
        </div>
      )}

      {/* --- IMAGE LAYER PROPERTIES --- */}
      {selectedLayer.type === "image" && (
        <div className="space-y-4">
          {/* Thumbnail preview */}
          {selectedLayer.src && (
            <div className="rounded-xl overflow-hidden border border-border bg-surface flex items-center justify-center p-2">
              <img
                src={selectedLayer.src}
                alt="Layer Preview"
                className="max-h-36 object-contain rounded-lg"
              />
            </div>
          )}

          {/* Background Removal / Cutout Button */}
          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">
              AI Background Removal
            </label>
            <button
              onClick={() => onRemoveBackground(selectedLayer)}
              disabled={isCutoutLoading}
              className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-primary/10 hover:bg-primary/20 text-primary border border-primary/20 font-semibold transition-all shadow-xs disabled:opacity-60"
            >
              {isCutoutLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  <span>Removing Background...</span>
                </>
              ) : (
                <>
                  <Scissors className="h-4 w-4" />
                  <span>Cutout / Remove Background</span>
                </>
              )}
            </button>
            <p className="mt-1 text-[10px] text-muted-foreground">
              Isolates the product with transparent alpha channel using local AI.
            </p>
          </div>

          {/* Flip Horizontal / Vertical */}
          <div>
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider block mb-1">
              Orientation
            </label>
            <div className="flex gap-2">
              <button
                onClick={() =>
                  onUpdateLayer(selectedLayer.id, { flipX: !selectedLayer.flipX })
                }
                className={cn(
                  "flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border text-xs font-medium transition-colors",
                  selectedLayer.flipX
                    ? "bg-primary/10 border-orange-300 text-primary"
                    : "bg-card border-border text-muted-foreground hover:bg-surface"
                )}
              >
                <FlipHorizontal className="h-3.5 w-3.5" />
                <span>Flip Horiz</span>
              </button>
              <button
                onClick={() =>
                  onUpdateLayer(selectedLayer.id, { flipY: !selectedLayer.flipY })
                }
                className={cn(
                  "flex-1 flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl border text-xs font-medium transition-colors",
                  selectedLayer.flipY
                    ? "bg-primary/10 border-orange-300 text-primary"
                    : "bg-card border-border text-muted-foreground hover:bg-surface"
                )}
              >
                <FlipVertical className="h-3.5 w-3.5" />
                <span>Flip Vert</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- COMMON PROPERTIES: OPACITY, DIMENSIONS, ROTATION --- */}
      <div className="space-y-3 pt-3 border-t border-border">
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">
              Opacity ({Math.round((selectedLayer.opacity ?? 1) * 100)}%)
            </label>
          </div>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={selectedLayer.opacity ?? 1}
            onChange={(e) =>
              onUpdateLayer(selectedLayer.id, { opacity: Number(e.target.value) })
            }
            className="w-full accent-primary"
          />
        </div>

        {/* Position and Dimensions Inputs */}
        <div className="grid grid-cols-2 gap-2 text-[11px]">
          <div className="bg-surface p-2 rounded-xl border border-border flex items-center justify-between">
            <span className="text-muted-foreground">X:</span>
            <input
              type="number"
              value={selectedLayer.x || 0}
              onChange={(e) => onUpdateLayer(selectedLayer.id, { x: Number(e.target.value) })}
              className="w-16 font-mono text-right bg-transparent focus:outline-none font-semibold text-foreground"
            />
          </div>
          <div className="bg-surface p-2 rounded-xl border border-border flex items-center justify-between">
            <span className="text-muted-foreground">Y:</span>
            <input
              type="number"
              value={selectedLayer.y || 0}
              onChange={(e) => onUpdateLayer(selectedLayer.id, { y: Number(e.target.value) })}
              className="w-16 font-mono text-right bg-transparent focus:outline-none font-semibold text-foreground"
            />
          </div>
          <div className="bg-surface p-2 rounded-xl border border-border flex items-center justify-between">
            <span className="text-muted-foreground">W:</span>
            <input
              type="number"
              value={selectedLayer.width || 0}
              onChange={(e) =>
                onUpdateLayer(selectedLayer.id, { width: Math.max(10, Number(e.target.value)) })
              }
              className="w-16 font-mono text-right bg-transparent focus:outline-none font-semibold text-foreground"
            />
          </div>
          <div className="bg-surface p-2 rounded-xl border border-border flex items-center justify-between">
            <span className="text-muted-foreground">H:</span>
            <input
              type="number"
              value={selectedLayer.height || 0}
              onChange={(e) =>
                onUpdateLayer(selectedLayer.id, { height: Math.max(10, Number(e.target.value)) })
              }
              className="w-16 font-mono text-right bg-transparent focus:outline-none font-semibold text-foreground"
            />
          </div>
        </div>
      </div>
    </div>
  );
}
