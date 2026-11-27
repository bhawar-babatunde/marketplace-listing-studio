"use client";

import React, { useState } from "react";
import { X, Image as ImageIcon, Check, Upload, Package } from "lucide-react";
import { FileDropzone } from "@/components/ui/file-dropzone";

interface ImageUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  productPhotos?: string[];
  brandLogo?: string;
  onSelectImage: (src: string, name: string) => void;
}

export function ImageUploadModal({
  isOpen,
  onClose,
  productPhotos = [],
  brandLogo,
  onSelectImage,
}: ImageUploadModalProps) {
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([]);
  const [uploading, setUploading] = useState(false);

  if (!isOpen) return null;

  const handleFilesChange = async (files: File[]) => {
    setUploadedFiles(files);
    if (files.length > 0) {
      setUploading(true);
      try {
        const formData = new FormData();
        formData.append("file", files[0]);

        const res = await fetch("/api/upload", {
          method: "POST",
          body: formData,
        });

        if (res.ok) {
          const data = await res.json();
          onSelectImage(data.url, files[0].name);
          onClose();
        } else {
          // Fallback to data URL
          const reader = new FileReader();
          reader.onload = (e) => {
            if (e.target?.result) {
              onSelectImage(e.target.result as string, files[0].name);
              onClose();
            }
          };
          reader.readAsDataURL(files[0]);
        }
      } catch {
        // Fallback to data URL
        const reader = new FileReader();
        reader.onload = (e) => {
          if (e.target?.result) {
            onSelectImage(e.target.result as string, files[0].name);
            onClose();
          }
        };
        reader.readAsDataURL(files[0]);
      } finally {
        setUploading(false);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="w-full max-w-xl rounded-2xl bg-card shadow-2xl border border-border overflow-hidden flex flex-col animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b border-border bg-surface/50">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-100 text-blue-600">
              <ImageIcon className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-foreground">Add Image Layer</h3>
              <p className="text-[11px] text-muted-foreground">
                Upload a graphic or pick from product photos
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

        {/* Body */}
        <div className="p-5 space-y-5 overflow-y-auto max-h-[70vh]">
          {/* FileDropzone Upload */}
          <div>
            <label className="block text-xs font-bold text-foreground mb-2">
              Upload New Image or Badge
            </label>
            <FileDropzone
              accept="image/png, image/jpeg, image/webp, image/svg+xml"
              maxFiles={1}
              maxSizeMb={10}
              onFilesChange={handleFilesChange}
              label="Drop image here, browse, or paste from clipboard"
              sublabel="PNG with transparency recommended for overlays and badges"
              disabled={uploading}
            />
          </div>

          {/* Existing Product Photos */}
          {productPhotos.length > 0 && (
            <div>
              <div className="flex items-center gap-1.5 mb-2">
                <Package className="h-3.5 w-3.5 text-muted-foreground" />
                <label className="text-xs font-bold text-foreground">
                  Or Insert Product Photo ({productPhotos.length})
                </label>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {productPhotos.map((photo, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      onSelectImage(photo, `Product Photo ${idx + 1}`);
                      onClose();
                    }}
                    className="group relative rounded-xl border border-border p-1.5 hover:border-primary hover:shadow-md transition-all bg-surface flex items-center justify-center aspect-square overflow-hidden"
                  >
                    <img
                      src={photo}
                      alt={`Product photo ${idx + 1}`}
                      className="h-full w-full object-contain rounded-lg group-hover:scale-105 transition-transform"
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center rounded-xl">
                      <span className="text-[10px] text-white font-bold bg-primary px-2 py-0.5 rounded-full">
                        Insert
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Brand Logo */}
          {brandLogo && (
            <div>
              <label className="block text-xs font-bold text-foreground mb-2">
                Brand Logo
              </label>
              <button
                type="button"
                onClick={() => {
                  onSelectImage(brandLogo, "Brand Logo");
                  onClose();
                }}
                className="flex items-center gap-3 p-3 rounded-xl border border-border hover:border-primary bg-surface hover:bg-orange-50/50 transition-all text-left w-full"
              >
                <img
                  src={brandLogo}
                  alt="Brand Logo"
                  className="h-10 w-10 object-contain rounded-lg image-review-backdrop bg-neutral-backdrop p-1 border border-neutral-backdrop-border"
                />
                <div>
                  <span className="font-semibold text-xs text-foreground block">
                    Insert Brand Logo
                  </span>
                  <span className="text-[11px] text-muted-foreground">
                    Add official brand mark onto canvas
                  </span>
                </div>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
