"use client";

import React, { useState, useRef, useEffect, useCallback } from "react";
import { UploadCloud, X, File as FileIcon, Image as ImageIcon, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

export interface FileItem {
  file: File;
  previewUrl?: string;
  id: string;
}

export interface FileDropzoneProps {
  onFilesChange?: (files: File[]) => void;
  accept?: string; // e.g. "image/png, image/jpeg, .csv, .pdf"
  maxFiles?: number;
  maxSizeMb?: number;
  multiple?: boolean;
  label?: string;
  sublabel?: string;
  className?: string;
  initialPreviews?: string[];
  disabled?: boolean;
}

export function FileDropzone({
  onFilesChange,
  accept = "image/png, image/jpeg, image/webp",
  maxFiles = 1,
  maxSizeMb = 10,
  multiple = false,
  label = "Drag & drop files, click to browse, or paste from clipboard",
  sublabel,
  className,
  initialPreviews = [],
  disabled = false,
}: FileDropzoneProps) {
  const [fileItems, setFileItems] = useState<FileItem[]>([]);
  const [isDragOver, setIsDragOver] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const notifyChange = (items: FileItem[]) => {
    if (onFilesChange) {
      onFilesChange(items.map((i) => i.file));
    }
  };

  const validateAndAddFiles = useCallback(
    (newFiles: File[]) => {
      setErrorMessage(null);
      if (disabled) return;

      const allowedTypes = accept
        .split(",")
        .map((t) => t.trim().toLowerCase());

      const validItems: FileItem[] = [];

      for (const file of newFiles) {
        // Size validation
        const sizeMb = file.size / (1024 * 1024);
        if (sizeMb > maxSizeMb) {
          setErrorMessage(`File "${file.name}" exceeds the ${maxSizeMb}MB limit.`);
          return;
        }

        // Type validation
        if (accept && accept !== "*") {
          const extension = "." + file.name.split(".").pop()?.toLowerCase();
          const mimeType = file.type.toLowerCase();

          const matches = allowedTypes.some((pattern) => {
            if (pattern.startsWith(".")) {
              return extension === pattern;
            }
            if (pattern.endsWith("/*")) {
              const prefix = pattern.replace("/*", "");
              return mimeType.startsWith(prefix);
            }
            return mimeType === pattern;
          });

          if (!matches) {
            setErrorMessage(`File type for "${file.name}" is not supported.`);
            return;
          }
        }

        const previewUrl = file.type.startsWith("image/")
          ? URL.createObjectURL(file)
          : undefined;

        validItems.push({
          file,
          previewUrl,
          id: `${file.name}-${file.lastModified}-${Math.random()}`,
        });
      }

      setFileItems((prev) => {
        let updated: FileItem[];
        if (multiple) {
          const combined = [...prev, ...validItems];
          if (maxFiles && combined.length > maxFiles) {
            setErrorMessage(`Maximum of ${maxFiles} files allowed.`);
            updated = combined.slice(0, maxFiles);
          } else {
            updated = combined;
          }
        } else {
          updated = validItems.slice(0, 1);
        }
        notifyChange(updated);
        return updated;
      });
    },
    [accept, disabled, maxFiles, maxSizeMb, multiple]
  );

  // Handle Clipboard Paste (e.g. screenshot or copied image from browser)
  useEffect(() => {
    const handlePaste = (e: ClipboardEvent) => {
      if (disabled) return;
      const items = e.clipboardData?.items;
      if (!items) return;

      const pastedFiles: File[] = [];
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.startsWith("image/")) {
          const file = items[i].getAsFile();
          if (file) {
            pastedFiles.push(file);
          }
        }
      }

      if (pastedFiles.length > 0) {
        validateAndAddFiles(pastedFiles);
      }
    };

    const container = containerRef.current;
    if (container) {
      container.addEventListener("paste", handlePaste);
    }
    return () => {
      if (container) {
        container.removeEventListener("paste", handlePaste);
      }
    };
  }, [disabled, validateAndAddFiles]);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) setIsDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragOver(false);
    if (disabled) return;

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      validateAndAddFiles(Array.from(e.dataTransfer.files));
    }
  };

  const handleRemove = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setFileItems((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      notifyChange(updated);
      return updated;
    });
  };

  return (
    <div className={cn("space-y-3", className)}>
      <div
        ref={containerRef}
        tabIndex={0}
        onClick={() => inputRef.current?.click()}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={cn(
          "relative border-2 border-dashed rounded-3xl p-6 text-center transition-all cursor-pointer focus:outline-none focus:ring-2 focus:ring-primary/20",
          isDragOver
            ? "border-primary bg-primary/5 scale-[0.99]"
            : "border-border hover:border-primary/50 hover:bg-surface/50 bg-card",
          disabled && "opacity-50 cursor-not-allowed hover:border-border hover:bg-card"
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          onChange={(e) => {
            if (e.target.files) {
              validateAndAddFiles(Array.from(e.target.files));
            }
          }}
          className="hidden"
        />

        <div className="flex flex-col items-center justify-center space-y-2 select-none">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center mb-1">
            <UploadCloud className="w-6 h-6" />
          </div>
          <p className="text-sm font-semibold text-foreground">{label}</p>
          <p className="text-xs text-muted-foreground">
            {sublabel ||
              `Supports ${accept.replace(/image\//g, "")} up to ${maxSizeMb}MB${
                multiple ? ` (max ${maxFiles} files)` : ""
              }`}
          </p>
        </div>
      </div>

      {/* Error Notice */}
      {errorMessage && (
        <div className="p-3 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* Thumbnails Preview Grid */}
      {(fileItems.length > 0 || initialPreviews.length > 0) && (
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3 pt-1">
          {fileItems.map((item) => (
            <div
              key={item.id}
              className="relative group rounded-2xl overflow-hidden image-review-backdrop bg-neutral-backdrop border border-neutral-backdrop-border aspect-square shadow-xs flex items-center justify-center"
            >
              {item.previewUrl ? (
                <img
                  src={item.previewUrl}
                  alt={item.file.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center p-2 text-center text-muted-foreground">
                  <FileIcon className="w-6 h-6 mb-1 text-muted-foreground" />
                  <span className="text-[10px] font-mono truncate max-w-full">
                    {item.file.name}
                  </span>
                </div>
              )}

              {/* Remove button */}
              <button
                type="button"
                onClick={(e) => handleRemove(item.id, e)}
                className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/60 hover:bg-black text-white flex items-center justify-center transition-all opacity-80 group-hover:opacity-100 shadow-sm"
                title="Remove file"
              >
                <X className="w-3.5 h-3.5" />
              </button>

              <div className="absolute bottom-0 inset-x-0 bg-black/40 backdrop-blur-xs px-2 py-0.5 text-[9px] text-white truncate text-center">
                {item.file.name}
              </div>
            </div>
          ))}

          {fileItems.length === 0 &&
            initialPreviews.map((url, idx) => (
              <div
                key={idx}
                className="relative rounded-2xl overflow-hidden image-review-backdrop bg-neutral-backdrop border border-neutral-backdrop-border aspect-square shadow-xs flex items-center justify-center"
              >
                <img src={url} alt={`Initial Preview ${idx}`} className="w-full h-full object-cover" />
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
