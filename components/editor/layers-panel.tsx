"use client";

import React, { useState } from "react";
import {
  Layers,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  Trash2,
  Copy,
  ChevronUp,
  ChevronDown,
  Type,
  Image as ImageIcon,
  Plus,
} from "lucide-react";
import { EditorLayer } from "./types";
import { cn } from "@/lib/utils";

interface LayersPanelProps {
  layers: EditorLayer[];
  selectedLayerId: string | null;
  onSelectLayer: (id: string | null) => void;
  onUpdateLayer: (id: string, updates: Partial<EditorLayer>) => void;
  onDeleteLayer: (id: string) => void;
  onDuplicateLayer: (id: string) => void;
  onReorderLayers: (newLayers: EditorLayer[]) => void;
  onAddTextLayer: () => void;
  onAddImageLayer: () => void;
}

export function LayersPanel({
  layers,
  selectedLayerId,
  onSelectLayer,
  onUpdateLayer,
  onDeleteLayer,
  onDuplicateLayer,
  onReorderLayers,
  onAddTextLayer,
  onAddImageLayer,
}: LayersPanelProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [tempName, setTempName] = useState("");

  // In Konva, elements later in the array render on top.
  // For standard layers panel UX, top layer in UI is rendered topmost.
  const reversedLayers = [...layers].reverse();

  const handleMoveUp = (id: string) => {
    const idx = layers.findIndex((l) => l.id === id);
    if (idx === -1 || idx === layers.length - 1) return;
    const next = [...layers];
    const temp = next[idx];
    next[idx] = next[idx + 1];
    next[idx + 1] = temp;
    onReorderLayers(next);
  };

  const handleMoveDown = (id: string) => {
    const idx = layers.findIndex((l) => l.id === id);
    if (idx <= 0) return;
    const next = [...layers];
    const temp = next[idx];
    next[idx] = next[idx - 1];
    next[idx - 1] = temp;
    onReorderLayers(next);
  };

  const handleBringToFront = (id: string) => {
    const layer = layers.find((l) => l.id === id);
    if (!layer) return;
    const filtered = layers.filter((l) => l.id !== id);
    onReorderLayers([...filtered, layer]);
  };

  const handleSendToBack = (id: string) => {
    const layer = layers.find((l) => l.id === id);
    if (!layer) return;
    const filtered = layers.filter((l) => l.id !== id);
    onReorderLayers([layer, ...filtered]);
  };

  return (
    <div className="w-72 bg-card border-l border-border flex flex-col h-full select-none">
      {/* Panel Header */}
      <div className="p-3 border-b border-border flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-primary" />
          <span className="text-xs font-bold text-foreground uppercase tracking-wider">
            Layers ({layers.length})
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={onAddTextLayer}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-black hover:bg-surface transition-colors"
            title="Add Text Layer"
          >
            <Type className="h-4 w-4" />
          </button>
          <button
            onClick={onAddImageLayer}
            className="p-1.5 rounded-lg text-muted-foreground hover:text-black hover:bg-surface transition-colors"
            title="Add Image Layer"
          >
            <ImageIcon className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Layer List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
        {reversedLayers.length === 0 ? (
          <div className="p-6 text-center text-xs text-muted-foreground">
            No layers yet. Click + Text or + Image above to add layers.
          </div>
        ) : (
          reversedLayers.map((layer) => {
            const isSelected = layer.id === selectedLayerId;
            return (
              <div
                key={layer.id}
                onClick={() => onSelectLayer(layer.id)}
                className={cn(
                  "group flex items-center justify-between p-2 rounded-xl text-xs border transition-all cursor-pointer",
                  isSelected
                    ? "bg-primary/10/80 border-orange-300 text-foreground shadow-sm"
                    : "bg-card border-border text-foreground hover:border-border hover:bg-surface/50"
                )}
              >
                {/* Left: Icon & Name */}
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <div
                    className={cn(
                      "flex h-6 w-6 shrink-0 items-center justify-center rounded-lg",
                      layer.type === "text"
                        ? "bg-purple-50 text-purple-600"
                        : "bg-blue-50 text-blue-600"
                    )}
                  >
                    {layer.type === "text" ? (
                      <Type className="h-3.5 w-3.5" />
                    ) : (
                      <ImageIcon className="h-3.5 w-3.5" />
                    )}
                  </div>

                  {editingId === layer.id ? (
                    <input
                      type="text"
                      value={tempName}
                      autoFocus
                      onChange={(e) => setTempName(e.target.value)}
                      onBlur={() => {
                        if (tempName.trim()) {
                          onUpdateLayer(layer.id, { name: tempName.trim() });
                        }
                        setEditingId(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          if (tempName.trim()) {
                            onUpdateLayer(layer.id, { name: tempName.trim() });
                          }
                          setEditingId(null);
                        }
                      }}
                      className="w-full bg-card border border-orange-400 rounded px-1.5 py-0.5 text-xs text-foreground focus:outline-none"
                    />
                  ) : (
                    <span
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        setEditingId(layer.id);
                        setTempName(layer.name || "");
                      }}
                      className="truncate font-medium text-foreground select-none"
                      title={layer.name}
                    >
                      {layer.name || (layer.type === "text" ? layer.text || "Text Layer" : "Image Layer")}
                    </span>
                  )}
                </div>

                {/* Right: Actions */}
                <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100">
                  {/* Hide / Show */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdateLayer(layer.id, { isHidden: !layer.isHidden });
                    }}
                    className={cn(
                      "p-1 rounded hover:bg-surface transition-colors",
                      layer.isHidden ? "text-muted-foreground" : "text-muted-foreground"
                    )}
                    title={layer.isHidden ? "Show layer" : "Hide layer"}
                  >
                    {layer.isHidden ? (
                      <EyeOff className="h-3.5 w-3.5 text-muted-foreground" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )}
                  </button>

                  {/* Lock / Unlock */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdateLayer(layer.id, { isLocked: !layer.isLocked });
                    }}
                    className={cn(
                      "p-1 rounded hover:bg-surface transition-colors",
                      layer.isLocked ? "text-amber-600" : "text-muted-foreground"
                    )}
                    title={layer.isLocked ? "Unlock layer" : "Lock layer"}
                  >
                    {layer.isLocked ? (
                      <Lock className="h-3.5 w-3.5 text-amber-600" />
                    ) : (
                      <Unlock className="h-3.5 w-3.5" />
                    )}
                  </button>

                  {/* Move Up / Down */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleMoveUp(layer.id);
                    }}
                    className="p-1 rounded hover:bg-surface text-muted-foreground"
                    title="Move Layer Forward"
                  >
                    <ChevronUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleMoveDown(layer.id);
                    }}
                    className="p-1 rounded hover:bg-surface text-muted-foreground"
                    title="Move Layer Backward"
                  >
                    <ChevronDown className="h-3.5 w-3.5" />
                  </button>

                  {/* Duplicate */}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onDuplicateLayer(layer.id);
                    }}
                    className="p-1 rounded hover:bg-surface text-muted-foreground hidden group-hover:inline-block"
                    title="Duplicate Layer"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>

                  {/* Delete (if not background) */}
                  {!layer.isBackground && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteLayer(layer.id);
                      }}
                      className="p-1 rounded hover:bg-red-50 text-muted-foreground hover:text-red-600 transition-colors"
                      title="Delete Layer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Panel Footer: Quick layer ordering tools */}
      {selectedLayerId && (
        <div className="p-2 border-t border-border bg-surface flex items-center justify-between text-[11px] text-muted-foreground">
          <button
            onClick={() => handleBringToFront(selectedLayerId)}
            className="hover:text-black font-semibold px-2 py-1 rounded hover:bg-card transition-colors"
          >
            Bring to Front
          </button>
          <button
            onClick={() => handleSendToBack(selectedLayerId)}
            className="hover:text-black font-semibold px-2 py-1 rounded hover:bg-card transition-colors"
          >
            Send to Back
          </button>
        </div>
      )}
    </div>
  );
}
