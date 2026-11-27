"use client";

import React, { useState } from "react";
import {
  Image as ImageIcon,
  Trash2,
  RefreshCw,
  CopyCheck,
  ArrowLeft,
  ArrowRight,
  GripVertical,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Sparkles,
  Info,
} from "lucide-react";
import { FileDropzone } from "@/components/ui/file-dropzone";

interface ProductPhotosPanelProps {
  productId: string;
  asin?: string | null;
  initialPhotos: string[];
  onPhotosUpdated?: () => void;
}

export function ProductPhotosPanel({
  productId,
  asin,
  initialPhotos,
  onPhotosUpdated,
}: ProductPhotosPanelProps) {
  const [photos, setPhotos] = useState<string[]>(initialPhotos);
  const [isRemovingDups, setIsRemovingDups] = useState(false);
  const [isRefetching, setIsRefetching] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [notice, setNotice] = useState<{ type: "success" | "error" | "info"; message: string } | null>(null);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);

  // Sync when initialPhotos changes
  React.useEffect(() => {
    setPhotos(initialPhotos);
  }, [initialPhotos]);

  const savePhotos = async (newPhotos: string[]) => {
    try {
      setPhotos(newPhotos);
      await fetch(`/api/products/${productId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sourceImages: newPhotos }),
      });
      if (onPhotosUpdated) onPhotosUpdated();
    } catch (err: any) {
      setNotice({ type: "error", message: `Failed to save photo changes: ${err.message}` });
    }
  };

  const handleRemoveDuplicates = async () => {
    try {
      setIsRemovingDups(true);
      setNotice(null);
      const res = await fetch(`/api/products/${productId}/photos/dedup`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to remove duplicates");
      }

      setPhotos(data.photos);
      setNotice({
        type: "success",
        message: data.message || `Removed ${data.removedCount} duplicates. ${data.photos.length} unique photos remain.`,
      });
      if (onPhotosUpdated) onPhotosUpdated();
    } catch (err: any) {
      setNotice({ type: "error", message: err.message });
    } finally {
      setIsRemovingDups(false);
    }
  };

  const handleRefetchPhotos = async () => {
    try {
      setIsRefetching(true);
      setNotice(null);
      const res = await fetch(`/api/products/${productId}/photos/refetch`, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to re-fetch photos");
      }
      if (data.blocked) {
        setNotice({ type: "error", message: data.message });
        return;
      }

      setPhotos(data.photos);
      setNotice({
        type: "success",
        message: data.message || `Re-fetched photos successfully. Kept ${data.photos.length} photos.`,
      });
      if (onPhotosUpdated) onPhotosUpdated();
    } catch (err: any) {
      setNotice({ type: "error", message: err.message });
    } finally {
      setIsRefetching(false);
    }
  };

  const handleDeletePhoto = async (index: number) => {
    const updated = photos.filter((_, i) => i !== index);
    await savePhotos(updated);
    setNotice({ type: "info", message: "Photo removed." });
  };

  const handleMovePhoto = async (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= photos.length) return;
    const reordered = [...photos];
    const [moved] = reordered.splice(fromIndex, 1);
    reordered.splice(toIndex, 0, moved);
    await savePhotos(reordered);
  };

  // Drag-and-drop reorder handlers
  const onDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = "move";
  };

  const onDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const onDrop = async (e: React.DragEvent, dropIndex: number) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === dropIndex) {
      setDraggedIndex(null);
      return;
    }
    await handleMovePhoto(draggedIndex, dropIndex);
    setDraggedIndex(null);
  };

  const handleUploadNewPhotos = async (files: File[]) => {
    if (files.length === 0) return;
    try {
      setIsUploading(true);
      const formData = new FormData();
      files.forEach((f) => formData.append("file", f));
      formData.append("folder", "products");

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.files) {
        throw new Error(data.error || "Upload failed");
      }

      const newUrls = data.files.map((f: any) => f.url);
      const combined = [...photos, ...newUrls].slice(0, 9);
      await savePhotos(combined);
      setNotice({
        type: "success",
        message: `Uploaded ${newUrls.length} new photo${newUrls.length === 1 ? "" : "s"}.`,
      });
    } catch (err: any) {
      setNotice({ type: "error", message: err.message });
    } finally {
      setIsUploading(false);
    }
  };

  const isScraped = (path: string) => path.includes("scraped_");

  return (
    <div className="rounded-2xl border border-border bg-card p-6 shadow-xs space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <ImageIcon className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-foreground">Product Photos & Gallery</h2>
              <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-semibold text-muted-foreground border border-border">
                {photos.length} / 9 photos
              </span>
            </div>
            <p className="text-xs text-muted-foreground">
              Slot 1 is the main listing photo. Drag cards to reorder.
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRemoveDuplicates}
            disabled={isRemovingDups || photos.length === 0}
            className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-foreground hover:bg-muted shadow-xs transition-colors disabled:opacity-50"
            title="Deduplicate photos using SHA-256 and perceptual 8x8 average hash"
          >
            {isRemovingDups ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
            ) : (
              <CopyCheck className="h-3.5 w-3.5 text-success" />
            )}
            <span>Remove duplicates</span>
          </button>

          {asin && (
            <button
              type="button"
              onClick={handleRefetchPhotos}
              disabled={isRefetching}
              className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-foreground hover:bg-muted shadow-xs transition-colors disabled:opacity-50"
              title="Re-fetch photos from Amazon (replaces scraped photos without deleting manual uploads)"
            >
              {isRefetching ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5 text-primary" />
              )}
              <span>Re-fetch photos</span>
            </button>
          )}
        </div>
      </div>

      {/* Notice Banner */}
      {notice && (
        <div
          className={`rounded-xl p-3 text-xs flex items-center justify-between gap-2 ${
            notice.type === "success"
              ? "bg-success/10 text-success border border-success/30"
              : notice.type === "error"
              ? "bg-destructive/10 text-destructive border border-destructive/30"
              : "bg-warning/10 text-warning border border-warning/30"
          }`}
        >
          <div className="flex items-center gap-2">
            {notice.type === "success" ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-success" />
            ) : notice.type === "error" ? (
              <AlertCircle className="h-4 w-4 shrink-0 text-destructive" />
            ) : (
              <Info className="h-4 w-4 shrink-0 text-warning" />
            )}
            <span className="font-medium">{notice.message}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-muted-foreground hover:text-foreground text-xs font-bold px-1"
          >
            ✕
          </button>
        </div>
      )}

      {/* Amazon Exposure Notice if < 3 photos */}
      {photos.length < 3 && (
        <div className="rounded-xl bg-warning/10 border border-warning/30 p-3 text-xs text-warning flex items-start gap-2.5">
          <Info className="h-4 w-4 shrink-0 text-warning mt-0.5" />
          <div>
            <span className="font-bold">Amazon only exposed {photos.length} image{photos.length === 1 ? "" : "s"}.</span>{" "}
            Drag more photos into the box below or upload manual product shots.
          </div>
        </div>
      )}

      {/* Photos Grid with Drag-to-reorder */}
      {photos.length > 0 ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3.5">
          {photos.map((url, i) => {
            const isMain = i === 0;
            const manual = !isScraped(url);
            const isDragging = draggedIndex === i;

            return (
              <div
                key={`${url}-${i}`}
                draggable
                onDragStart={(e) => onDragStart(e, i)}
                onDragOver={(e) => onDragOver(e, i)}
                onDrop={(e) => onDrop(e, i)}
                className={`group relative rounded-2xl border bg-card p-2.5 shadow-xs transition-all cursor-grab active:cursor-grabbing ${
                  isMain
                    ? "border-primary ring-2 ring-primary/20"
                    : "border-border hover:border-muted-foreground/40"
                } ${isDragging ? "opacity-40 scale-95 border-dashed border-muted-foreground" : ""}`}
              >
                {/* Image Container - Strictly neutral backdrop for image review */}
                <div className="relative aspect-square w-full overflow-hidden rounded-xl image-review-backdrop flex items-center justify-center border border-neutral-backdrop-border">
                  <img
                    src={url}
                    alt={`Product photo ${i + 1}`}
                    className="h-full w-full object-contain p-1.5 transition-transform group-hover:scale-105"
                  />

                  {/* Slot Badge */}
                  <span
                    className={`absolute top-2 left-2 rounded-full px-2 py-0.5 text-[10px] font-bold shadow-xs backdrop-blur-xs ${
                      isMain
                        ? "bg-primary text-primary-foreground"
                        : "bg-black/60 text-white"
                    }`}
                  >
                    {isMain ? "Slot 1 • Main" : `Slot ${i + 1}`}
                  </span>

                  {/* Manual vs Scraped Badge */}
                  <span
                    className={`absolute bottom-2 left-2 rounded-md px-1.5 py-0.5 text-[9px] font-semibold ${
                      manual
                        ? "bg-primary/15 text-primary"
                        : "bg-muted text-muted-foreground border border-border"
                    }`}
                  >
                    {manual ? "Manual" : "Scraped"}
                  </span>

                  {/* Delete Button */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeletePhoto(i);
                    }}
                    className="absolute top-2 right-2 rounded-full bg-card/90 p-1.5 text-muted-foreground hover:bg-destructive/10 hover:text-destructive shadow-xs opacity-0 group-hover:opacity-100 transition-opacity"
                    title="Delete photo"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Card Footer: Reorder Controls */}
                <div className="mt-2 flex items-center justify-between text-[11px] text-muted-foreground pt-1 border-t border-border/50">
                  <div className="flex items-center gap-1 text-muted-foreground/60">
                    <GripVertical className="h-3.5 w-3.5" />
                    <span className="text-[10px] font-mono font-medium">#{i + 1}</span>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleMovePhoto(i, i - 1)}
                      disabled={i === 0}
                      className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-20"
                      title="Move photo left"
                    >
                      <ArrowLeft className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMovePhoto(i, i + 1)}
                      disabled={i === photos.length - 1}
                      className="rounded p-1 text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-20"
                      title="Move photo right"
                    >
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-dashed border-border p-8 text-center text-muted-foreground">
          <ImageIcon className="mx-auto h-8 w-8 text-muted-foreground/40 mb-2" />
          <p className="text-xs font-semibold">No photos available for this product yet</p>
        </div>
      )}

      {/* Upload More Photos Dropzone */}
      {photos.length < 9 && (
        <div className="space-y-2 pt-2 border-t border-border">
          <label className="block text-xs font-bold text-muted-foreground uppercase tracking-wider">
            Add More Photos ({9 - photos.length} slots remaining)
          </label>
          <FileDropzone
            accept="image/png, image/jpeg, image/webp"
            maxFiles={9 - photos.length}
            multiple
            disabled={isUploading}
            onFilesChange={handleUploadNewPhotos}
            label="Drop product photos here (drag & drop, click to browse, or paste image with Ctrl+V)"
            sublabel="PNG, JPEG, WebP up to 10MB"
          />
        </div>
      )}
    </div>
  );
}
