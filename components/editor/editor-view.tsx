"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Sparkles,
  Wand2,
  Save,
  Download,
  Loader2,
  Check,
  ChevronDown,
  Layers as LayersIcon,
  HelpCircle,
  Scissors,
  Type,
  Image as ImageIcon,
  Keyboard,
  X,
} from "lucide-react";
import dynamic from "next/dynamic";
import { EditorLayer, BrandProfileContext, AssetVersionInfo } from "./types";
import type { EditorCanvasRef } from "./editor-canvas";

const EditorCanvas = dynamic(
  () => import("./editor-canvas").then((mod) => mod.EditorCanvas),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full min-h-[400px] items-center justify-center image-review-backdrop bg-neutral-backdrop">
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
          <span className="text-xs font-medium text-muted-foreground">Loading Canvas Viewport...</span>
        </div>
      </div>
    ),
  }
);
import { LayersPanel } from "./layers-panel";
import { PropertiesPanel } from "./properties-panel";
import { SpotEditModal } from "./spot-edit-modal";
import { ExportModal } from "./export-modal";
import { ImageUploadModal } from "./image-upload-modal";
import { cn } from "@/lib/utils";

interface EditorViewProps {
  initialAssetId?: string;
  initialListingId?: string;
}

export function EditorView({ initialAssetId, initialListingId }: EditorViewProps) {
  const router = useRouter();
  const canvasRef = useRef<EditorCanvasRef>(null);

  // Core Asset & Listing Data
  const [assetId, setAssetId] = useState<string | null>(initialAssetId || null);
  const [asset, setAsset] = useState<any>(null);
  const [versions, setVersions] = useState<AssetVersionInfo[]>([]);
  const [listing, setListing] = useState<any>(null);
  const [product, setProduct] = useState<any>(null);
  const [brandProfile, setBrandProfile] = useState<BrandProfileContext | null>(null);
  const [strategySlot, setStrategySlot] = useState<any>(null);
  const [productPhotos, setProductPhotos] = useState<string[]>([]);

  // Editor State
  const [layers, setLayers] = useState<EditorLayer[]>([]);
  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [zoom, setZoom] = useState<number>(0.38);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [savedSuccess, setSavedSuccess] = useState<boolean>(false);
  const [converting, setConverting] = useState<boolean>(false);
  const [cutoutLoading, setCutoutLoading] = useState<boolean>(false);
  const [exporting, setExporting] = useState<boolean>(false);

  // Modals
  const [spotEditOpen, setSpotEditOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [exportResult, setExportResult] = useState<any>(null);
  const [imageUploadOpen, setImageUploadOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);

  // Undo / Redo History
  const [history, setHistory] = useState<EditorLayer[][]>([]);
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const isUndoRedoAction = useRef(false);

  // Push new state to history
  const pushHistory = useCallback(
    (newLayers: EditorLayer[]) => {
      if (isUndoRedoAction.current) {
        isUndoRedoAction.current = false;
        return;
      }
      setHistory((prev) => {
        const sliced = prev.slice(0, historyIndex + 1);
        return [...sliced, newLayers].slice(-30); // keep last 30 states
      });
      setHistoryIndex((prev) => Math.min(prev + 1, 29));
    },
    [historyIndex]
  );

  // Load Asset details and layers
  const loadAsset = async (targetId: string) => {
    try {
      setLoading(true);
      const res = await fetch(`/api/editor/asset/${targetId}`);
      if (!res.ok) throw new Error("Asset not found");
      const data = await res.json();

      setAsset(data.asset);
      setVersions(data.versions || []);
      setListing(data.listing);
      setProduct(data.product);
      setBrandProfile(data.brandProfile);
      setStrategySlot(data.strategySlot);
      setProductPhotos(data.productPhotos || []);

      // Load layers
      let loadedLayers: EditorLayer[] = [];
      if (data.asset.layersJson) {
        try {
          loadedLayers = JSON.parse(data.asset.layersJson);
        } catch {
          loadedLayers = [];
        }
      }

      // If no layers saved yet, create default background image layer
      if (loadedLayers.length === 0 && data.asset.imagePath) {
        loadedLayers = [
          {
            id: "layer-bg",
            name: "Background Image",
            type: "image",
            src: data.asset.imagePath,
            x: 0,
            y: 0,
            width: 2000,
            height: 2000,
            rotation: 0,
            opacity: 1,
            isLocked: true,
            isHidden: false,
            isBackground: true,
          },
        ];
      }

      setLayers(loadedLayers);
      setHistory([loadedLayers]);
      setHistoryIndex(0);
      if (loadedLayers.length > 0) {
        setSelectedLayerId(loadedLayers[0].id);
      }
    } catch (err: any) {
      console.error("Failed to load asset in editor:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (assetId) {
      loadAsset(assetId);
    } else {
      setLoading(false);
    }
  }, [assetId]);

  // Update a single layer
  const handleUpdateLayer = (id: string, updates: Partial<EditorLayer>) => {
    setLayers((prev) => {
      const next = prev.map((l) => (l.id === id ? { ...l, ...updates } : l));
      pushHistory(next);
      return next;
    });
  };

  // Reorder layers
  const handleReorderLayers = (newLayers: EditorLayer[]) => {
    setLayers(newLayers);
    pushHistory(newLayers);
  };

  // Delete layer
  const handleDeleteLayer = (id: string) => {
    setLayers((prev) => {
      const next = prev.filter((l) => l.id !== id);
      pushHistory(next);
      return next;
    });
    if (selectedLayerId === id) {
      setSelectedLayerId(null);
    }
  };

  // Duplicate layer
  const handleDuplicateLayer = (id: string) => {
    const target = layers.find((l) => l.id === id);
    if (!target) return;
    const duplicated: EditorLayer = {
      ...target,
      id: `layer-${target.type}-${Date.now()}`,
      name: `${target.name} (Copy)`,
      x: target.x + 40,
      y: target.y + 40,
      isBackground: false,
    };
    const next = [...layers, duplicated];
    setLayers(next);
    pushHistory(next);
    setSelectedLayerId(duplicated.id);
  };

  // Add new Text Layer
  const handleAddTextLayer = () => {
    const primaryFont = Array.isArray(brandProfile?.fonts)
      ? brandProfile?.fonts?.[0] || "Inter"
      : (brandProfile?.fonts as any)?.heading || "Inter";
    const primaryColor = brandProfile?.colors?.[0] || "#D65A31";

    const newText: EditorLayer = {
      id: `layer-text-${Date.now()}`,
      name: "New Text Layer",
      type: "text",
      text: "Double click to edit text",
      fontSize: 54,
      fontFamily: primaryFont,
      fontWeight: "bold",
      fill: "#FFFFFF",
      stroke: "#000000",
      strokeWidth: 3,
      shadowColor: "rgba(0,0,0,0.4)",
      shadowBlur: 10,
      shadowOffsetX: 2,
      shadowOffsetY: 3,
      align: "center",
      x: 300,
      y: 900,
      width: 1400,
      height: 100,
      rotation: 0,
      opacity: 1,
      isLocked: false,
      isHidden: false,
    };

    const next = [...layers, newText];
    setLayers(next);
    pushHistory(next);
    setSelectedLayerId(newText.id);
  };

  // Add new Image Layer
  const handleAddImageLayerFromSrc = (src: string, name: string) => {
    const newImg: EditorLayer = {
      id: `layer-img-${Date.now()}`,
      name: name || "Image Layer",
      type: "image",
      src,
      x: 500,
      y: 500,
      width: 1000,
      height: 1000,
      rotation: 0,
      opacity: 1,
      isLocked: false,
      isHidden: false,
    };

    const next = [...layers, newImg];
    setLayers(next);
    pushHistory(next);
    setSelectedLayerId(newImg.id);
  };

  // Alignment helper
  const handleAlign = (alignment: "left" | "center" | "right" | "top" | "middle" | "bottom") => {
    if (!selectedLayerId) return;
    const layer = layers.find((l) => l.id === selectedLayerId);
    if (!layer || layer.isLocked) return;

    let updates: Partial<EditorLayer> = {};
    if (alignment === "left") updates.x = 0;
    else if (alignment === "center") updates.x = Math.round((2000 - layer.width) / 2);
    else if (alignment === "right") updates.x = Math.round(2000 - layer.width);
    else if (alignment === "top") updates.y = 0;
    else if (alignment === "middle") updates.y = Math.round((2000 - layer.height) / 2);
    else if (alignment === "bottom") updates.y = Math.round(2000 - layer.height);

    handleUpdateLayer(selectedLayerId, updates);
  };

  // Undo / Redo
  const handleUndo = () => {
    if (historyIndex > 0) {
      isUndoRedoAction.current = true;
      const targetState = history[historyIndex - 1];
      setHistoryIndex((prev) => prev - 1);
      setLayers(targetState);
    }
  };

  const handleRedo = () => {
    if (historyIndex < history.length - 1) {
      isUndoRedoAction.current = true;
      const targetState = history[historyIndex + 1];
      setHistoryIndex((prev) => prev + 1);
      setLayers(targetState);
    }
  };

  // Keyboard Shortcuts: Ctrl+Z, Ctrl+Y, Delete, Arrow keys
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if typing in textarea or input
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if (
        ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "z")
      ) {
        e.preventDefault();
        handleRedo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") {
        if (selectedLayerId) {
          e.preventDefault();
          handleDuplicateLayer(selectedLayerId);
        }
      } else if (e.key === "Escape") {
        e.preventDefault();
        setSelectedLayerId(null);
        setShortcutsOpen(false);
      } else if (e.key === "?" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
      } else if (e.key === "Delete" || e.key === "Backspace") {
        if (selectedLayerId) {
          const l = layers.find((item) => item.id === selectedLayerId);
          if (l && !l.isBackground && !l.isLocked) {
            e.preventDefault();
            handleDeleteLayer(selectedLayerId);
          }
        }
      } else if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
        if (selectedLayerId) {
          const l = layers.find((item) => item.id === selectedLayerId);
          if (l && !l.isLocked) {
            e.preventDefault();
            const step = e.shiftKey ? 15 : 2;
            let dx = 0;
            let dy = 0;
            if (e.key === "ArrowUp") dy = -step;
            if (e.key === "ArrowDown") dy = step;
            if (e.key === "ArrowLeft") dx = -step;
            if (e.key === "ArrowRight") dx = step;
            handleUpdateLayer(selectedLayerId, { x: l.x + dx, y: l.y + dy });
          }
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [historyIndex, history, selectedLayerId, layers]);

  // Convert to Layers (Feature 7)
  const handleConvertToLayers = async () => {
    if (!assetId) return;
    try {
      setConverting(true);
      const res = await fetch("/api/editor/convert-to-layers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assetId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to convert to layers");

      // Replace or prepend layers
      setLayers(data.layers);
      pushHistory(data.layers);
      if (data.layers.length > 1) {
        setSelectedLayerId(data.layers[1].id);
      }
    } catch (err: any) {
      alert("Error converting to layers: " + err.message);
    } finally {
      setConverting(false);
    }
  };

  // Background Removal (Feature 9)
  const handleRemoveBackground = async (layer: EditorLayer) => {
    if (!layer.src) return;
    try {
      setCutoutLoading(true);
      const res = await fetch("/api/editor/cutout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          imagePath: layer.src,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Cutout failed");

      // Update layer with cutout transparent image
      handleUpdateLayer(layer.id, {
        src: data.cutoutPath,
        originalSrc: layer.src,
        name: `${layer.name} (Cutout)`,
      });
    } catch (err: any) {
      alert("Background removal failed: " + err.message);
    } finally {
      setCutoutLoading(false);
    }
  };

  // Save Layers on Asset (Feature 12)
  const handleSave = async () => {
    if (!assetId) return;
    try {
      setSaving(true);
      setSavedSuccess(false);

      const res = await fetch(`/api/editor/asset/${assetId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          layersJson: layers,
        }),
      });

      if (!res.ok) throw new Error("Failed to save layers");

      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 3000);
    } catch (err: any) {
      alert("Save failed: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  // Export PNG at 2000x2000 + 1000x1000 (Feature 11)
  const handleExport = async () => {
    if (!canvasRef.current) return;
    try {
      setExporting(true);

      // Render high-res stage data URL (scale factor 1 for 2000x2000 base)
      const dataUrl = canvasRef.current.getStageDataUrl(1 / zoom);
      if (!dataUrl) throw new Error("Could not capture canvas buffer");

      const res = await fetch("/api/editor/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          assetId,
          listingId: listing?.id,
          dataUrl,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Export failed");

      setExportResult(data);
      setExportOpen(true);
    } catch (err: any) {
      alert("Export failed: " + err.message);
    } finally {
      setExporting(false);
    }
  };

  // Switch Version
  const handleSelectVersion = (targetVersionAssetId: string) => {
    if (targetVersionAssetId === assetId) return;
    setAssetId(targetVersionAssetId);
  };

  const selectedLayer = layers.find((l) => l.id === selectedLayerId) || null;

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-xs font-semibold text-muted-foreground">Opening Visual Studio Editor...</p>
        </div>
      </div>
    );
  }

  if (!asset && !loading) {
    return (
      <div className="flex h-screen flex-col items-center justify-center bg-background p-6 text-center">
        <div className="h-12 w-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-4">
          <LayersIcon className="h-6 w-6" />
        </div>
        <h2 className="text-base font-bold text-foreground">No Asset Selected</h2>
        <p className="text-xs text-muted-foreground mt-1 max-w-sm">
          Please open the editor from the Images tab of your listing or select a generated asset.
        </p>
        {listing?.id ? (
          <Link
            href={`/listings/${listing.id}?step=images`}
            className="mt-4 px-4 py-2 bg-primary text-white text-xs font-semibold rounded-xl hover:bg-primary/90 transition-colors"
          >
            ← Back to Listing Images
          </Link>
        ) : (
          <Link
            href="/studio/create/listings"
            className="mt-4 px-4 py-2 bg-primary text-white text-xs font-semibold rounded-xl hover:bg-primary/90 transition-colors"
          >
            Browse Listings
          </Link>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col h-screen bg-background overflow-hidden select-none">
      {/* --- TOP TOOLBAR --- */}
      <header className="h-14 bg-card border-b border-border px-4 flex items-center justify-between shrink-0 z-20 shadow-xs">
        {/* Left: Navigation & Asset Info */}
        <div className="flex items-center gap-3">
          <Link
            href={listing ? `/listings/${listing.id}?step=images` : "/studio/create"}
            className="p-1.5 rounded-xl border border-border text-muted-foreground hover:text-foreground hover:bg-surface transition-colors"
            title="Return to Images"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>

          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-xs text-foreground">
                Slot {asset.slot}: {strategySlot?.headline || `Visual ${asset.slot}`}
              </span>
              <span className="px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 text-[10px] font-bold">
                v{asset.version || 1}
              </span>
            </div>
            <p className="text-[10px] text-muted-foreground truncate max-w-xs">
              {product?.title || "Listing Studio Asset"}
            </p>
          </div>

          {/* Version Switcher if multiple versions exist */}
          {versions.length > 1 && (
            <div className="relative ml-2">
              <select
                value={asset.id}
                onChange={(e) => handleSelectVersion(e.target.value)}
                className="text-[11px] font-semibold bg-surface border border-border rounded-lg px-2 py-1 text-foreground hover:bg-surface cursor-pointer focus:outline-none"
              >
                {versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    v{v.version} {v.id === asset.id ? "• Active" : ""}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Center: Quick Action Buttons */}
        <div className="flex items-center gap-2">
          {/* Undo / Redo */}
          <div className="flex items-center bg-surface p-0.5 rounded-xl border border-border">
            <button
              onClick={handleUndo}
              disabled={historyIndex <= 0}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 transition-all"
              title="Undo (Ctrl+Z)"
            >
              <Undo2 className="h-4 w-4" />
            </button>
            <button
              onClick={handleRedo}
              disabled={historyIndex >= history.length - 1}
              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 transition-all"
              title="Redo (Ctrl+Y)"
            >
              <Redo2 className="h-4 w-4" />
            </button>
          </div>

          {/* Zoom controls */}
          <div className="flex items-center bg-surface p-0.5 rounded-xl border border-border text-xs text-muted-foreground">
            <button
              onClick={() => setZoom((z) => Math.max(0.2, Number((z - 0.05).toFixed(2))))}
              className="p-1.5 rounded-lg hover:text-foreground hover:bg-muted transition-all"
              title="Zoom Out"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="px-2 font-mono font-semibold text-[11px]">{Math.round(zoom * 100)}%</span>
            <button
              onClick={() => setZoom((z) => Math.min(1.2, Number((z + 0.05).toFixed(2))))}
              className="p-1.5 rounded-lg hover:text-foreground hover:bg-muted transition-all"
              title="Zoom In"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
            <button
              onClick={() => setZoom(0.38)}
              className="p-1.5 rounded-lg hover:text-foreground hover:bg-muted transition-all"
              title="Fit to Screen"
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="h-4 w-px bg-border mx-1" />

          {/* Convert to Layers Button (Feature 7) */}
          <button
            onClick={handleConvertToLayers}
            disabled={converting}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-purple-50 text-purple-700 hover:bg-purple-100 border border-purple-200 text-xs font-semibold shadow-2xs transition-all disabled:opacity-50"
            title="Generate editable headline & supporting points text layers from strategy"
          >
            {converting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-purple-600" />
            ) : (
              <Sparkles className="h-3.5 w-3.5 text-purple-600" />
            )}
            <span>Convert to Layers</span>
          </button>

          {/* Spot Edit Button (Feature 8) */}
          <button
            onClick={() => setSpotEditOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary/10 text-primary hover:bg-primary/20 border border-primary/20 text-xs font-semibold shadow-2xs transition-all"
            title="Describe one change to create a modified new version"
          >
            <Wand2 className="h-3.5 w-3.5" />
            <span>Spot Edit</span>
          </button>

          {/* Keyboard Shortcuts Button */}
          <button
            onClick={() => setShortcutsOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-border bg-surface hover:bg-surface-hover text-muted-foreground hover:text-foreground text-xs font-semibold shadow-2xs transition-all"
            title="Keyboard Shortcuts (?)"
          >
            <Keyboard className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Shortcuts</span>
          </button>
        </div>

        {/* Right: Save & Export */}
        <div className="flex items-center gap-2">
          {/* Save Layers */}
          <button
            onClick={handleSave}
            disabled={saving}
            className={cn(
              "inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-all shadow-2xs",
              savedSuccess
                ? "bg-emerald-50 text-emerald-700 border-emerald-300"
                : "bg-card text-foreground hover:bg-surface border-border"
            )}
          >
            {saving ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
            ) : savedSuccess ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Save className="h-3.5 w-3.5 text-muted-foreground" />
            )}
            <span>{savedSuccess ? "Saved!" : "Save Layers"}</span>
          </button>

          {/* Export PNG 2000x2000 + 1000x1000 */}
          <button
            onClick={handleExport}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-primary hover:bg-primary/90 text-white text-xs font-semibold shadow-xs transition-all disabled:opacity-50"
          >
            {exporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            <span>Export PNG</span>
          </button>
        </div>
      </header>

      {/* --- MAIN WORKSPACE AREA --- */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* Left: Layers Panel */}
        <LayersPanel
          layers={layers}
          selectedLayerId={selectedLayerId}
          onSelectLayer={setSelectedLayerId}
          onUpdateLayer={handleUpdateLayer}
          onDeleteLayer={handleDeleteLayer}
          onDuplicateLayer={handleDuplicateLayer}
          onReorderLayers={handleReorderLayers}
          onAddTextLayer={handleAddTextLayer}
          onAddImageLayer={() => setImageUploadOpen(true)}
        />

        {/* Center: Konva Canvas Viewport */}
        <main
          className="flex-1 overflow-auto flex items-center justify-center p-8 image-review-backdrop bg-neutral-backdrop relative"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              setSelectedLayerId(null);
            }
          }}
        >
          <EditorCanvas
            ref={canvasRef as any}
            canvasRef={canvasRef}
            layers={layers}
            selectedLayerId={selectedLayerId}
            onSelectLayer={setSelectedLayerId}
            onUpdateLayer={handleUpdateLayer}
            canvasWidth={2000}
            canvasHeight={2000}
            zoom={zoom}
            onDoubleClickText={(layer) => {
              setSelectedLayerId(layer.id);
            }}
          />
        </main>

        {/* Right: Properties Panel */}
        <PropertiesPanel
          selectedLayer={selectedLayer}
          brandProfile={brandProfile}
          onUpdateLayer={handleUpdateLayer}
          onAlign={handleAlign}
          onRemoveBackground={handleRemoveBackground}
          isCutoutLoading={cutoutLoading}
          canvasWidth={2000}
          canvasHeight={2000}
        />
      </div>

      {/* --- MODALS --- */}
      {/* Spot Edit Modal */}
      <SpotEditModal
        isOpen={spotEditOpen}
        onClose={() => setSpotEditOpen(false)}
        assetId={asset.id}
        currentImagePath={asset.imagePath}
        currentVersion={asset.version || 1}
        onSpotEditComplete={(newAsset) => {
          setAssetId(newAsset.id);
        }}
      />

      {/* Export Modal */}
      <ExportModal
        isOpen={exportOpen}
        onClose={() => setExportOpen(false)}
        exportResult={exportResult}
      />

      {/* Image Upload Modal */}
      <ImageUploadModal
        isOpen={imageUploadOpen}
        onClose={() => setImageUploadOpen(false)}
        productPhotos={productPhotos}
        brandLogo={brandProfile?.logoPath}
        onSelectImage={(src, name) => handleAddImageLayerFromSrc(src, name)}
      />

      {/* Keyboard Shortcuts Dialog */}
      {shortcutsOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4">
          <div className="w-full max-w-md rounded-3xl bg-card border border-border shadow-2xl overflow-hidden p-6 animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-4 border-b border-border">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-primary-light text-primary border border-primary/20 flex items-center justify-center">
                  <Keyboard className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-foreground">Editor Keyboard Shortcuts</h3>
              </div>
              <button
                onClick={() => setShortcutsOpen(false)}
                className="p-1 rounded-xl text-muted-foreground hover:text-foreground hover:bg-surface transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2 text-xs">
              <div className="flex items-center justify-between py-1.5 border-b border-border/50">
                <span className="text-muted-foreground">Undo action</span>
                <kbd className="px-2 py-0.5 rounded-md bg-surface border border-border font-mono text-[11px] font-semibold text-foreground">
                  Ctrl + Z
                </kbd>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-border/50">
                <span className="text-muted-foreground">Redo action</span>
                <kbd className="px-2 py-0.5 rounded-md bg-surface border border-border font-mono text-[11px] font-semibold text-foreground">
                  Ctrl + Y / Ctrl + Shift + Z
                </kbd>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-border/50">
                <span className="text-muted-foreground">Duplicate selected layer</span>
                <kbd className="px-2 py-0.5 rounded-md bg-surface border border-border font-mono text-[11px] font-semibold text-foreground">
                  Ctrl + D
                </kbd>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-border/50">
                <span className="text-muted-foreground">Delete selected layer</span>
                <kbd className="px-2 py-0.5 rounded-md bg-surface border border-border font-mono text-[11px] font-semibold text-foreground">
                  Delete / Backspace
                </kbd>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-border/50">
                <span className="text-muted-foreground">Nudge position (2px)</span>
                <kbd className="px-2 py-0.5 rounded-md bg-surface border border-border font-mono text-[11px] font-semibold text-foreground">
                  Arrow Keys
                </kbd>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-border/50">
                <span className="text-muted-foreground">Jump position (15px)</span>
                <kbd className="px-2 py-0.5 rounded-md bg-surface border border-border font-mono text-[11px] font-semibold text-foreground">
                  Shift + Arrow Keys
                </kbd>
              </div>
              <div className="flex items-center justify-between py-1.5 border-b border-border/50">
                <span className="text-muted-foreground">Deselect layer / Close modal</span>
                <kbd className="px-2 py-0.5 rounded-md bg-surface border border-border font-mono text-[11px] font-semibold text-foreground">
                  Escape
                </kbd>
              </div>
              <div className="flex items-center justify-between py-1.5">
                <span className="text-muted-foreground">Toggle shortcuts cheat sheet</span>
                <kbd className="px-2 py-0.5 rounded-md bg-surface border border-border font-mono text-[11px] font-semibold text-foreground">
                  ?
                </kbd>
              </div>
            </div>

            <div className="mt-5 pt-3 border-t border-border flex justify-end">
              <button
                type="button"
                onClick={() => setShortcutsOpen(false)}
                className="px-4 py-1.5 rounded-xl bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary-hover shadow-xs transition-colors"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
