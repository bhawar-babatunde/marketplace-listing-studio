"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  Box,
  Sparkles,
  ArrowLeft,
  Loader2,
  Copy,
  Check,
  ImageIcon,
  Wand2,
  Layers,
  Palette,
  ExternalLink,
} from "lucide-react";
import { PackagingConcept } from "@/server/services/packaging";
import { cn } from "@/lib/utils";

interface ProductOption {
  id: string;
  title: string;
  brand?: string;
  category?: string;
}

export default function PackagingIdeaGeneratorPage() {
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [manualTitle, setManualTitle] = useState("");
  const [manualBrand, setManualBrand] = useState("");
  const [manualCategory, setManualCategory] = useState("");
  const [manualFeatures, setManualFeatures] = useState("");

  const [loading, setLoading] = useState(false);
  const [generatingMockupId, setGeneratingMockupId] = useState<number | null>(null);
  const [concepts, setConcepts] = useState<PackagingConcept[]>([]);
  const [mockupImages, setMockupImages] = useState<Record<number, string>>({});
  const [copiedId, setCopiedId] = useState<number | null>(null);

  useEffect(() => {
    document.title = "Packaging Idea Generator | Utility Labs";
    const loadProducts = async () => {
      try {
        const res = await fetch("/api/products");
        if (res.ok) {
          const data = await res.json();
          setProducts(data.products || []);
        }
      } catch (err) {
        console.error("Failed to load products:", err);
      }
    };
    loadProducts();
  }, []);

  const handleGenerate = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/utility-labs/packaging", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: selectedProductId || undefined,
          title: manualTitle || undefined,
          brand: manualBrand || undefined,
          category: manualCategory || undefined,
          features: manualFeatures || undefined,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Generation failed");
      }

      const data = await res.json();
      setConcepts(data.concepts || []);
    } catch (err: any) {
      alert(err.message || "Failed to generate packaging concepts");
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateMockup = async (concept: PackagingConcept) => {
    try {
      setGeneratingMockupId(concept.id);
      const res = await fetch("/api/utility-labs/packaging/mockup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: concept.image_prompt }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || "Mockup generation failed");
      }

      const data = await res.json();
      setMockupImages((prev) => ({ ...prev, [concept.id]: data.imageUrl }));
    } catch (err: any) {
      alert(err.message || "Failed to generate mockup");
    } finally {
      setGeneratingMockupId(null);
    }
  };

  const copyPrompt = (id: number, text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto p-6">
      {/* Top Breadcrumb & Back */}
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Link
          href="/studio/utility-labs"
          className="hover:text-foreground transition-colors flex items-center gap-1 font-medium"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Utility Labs</span>
        </Link>
        <span>/</span>
        <span className="text-foreground font-semibold">Packaging Idea Generator</span>
      </div>

      {/* Page Title */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight flex items-center gap-2.5">
            <Box className="w-6 h-6 text-primary" />
            <span>Packaging Idea Generator</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Produce 15 packaging visual concepts derived directly from product photos with design rationale.
          </p>
        </div>
      </div>

      {/* Intake Card */}
      <div className="bg-card rounded-3xl border border-border p-6 shadow-xs space-y-4">
        <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
          <Palette className="w-4 h-4 text-primary" />
          <span>Product Source & Details</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">Select from Catalog</label>
            <select
              value={selectedProductId}
              onChange={(e) => {
                setSelectedProductId(e.target.value);
                const p = products.find((prod) => prod.id === e.target.value);
                if (p) {
                  setManualTitle(p.title);
                  setManualBrand(p.brand || "");
                  setManualCategory(p.category || "");
                }
              }}
              className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            >
              <option value="">-- Choose existing product or enter below --</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title} {p.brand ? `(${p.brand})` : ""}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">Product Title</label>
            <input
              type="text"
              value={manualTitle}
              onChange={(e) => setManualTitle(e.target.value)}
              placeholder="e.g. Organic Cold-Pressed Argan Hair Serum"
              className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">Brand Name</label>
            <input
              type="text"
              value={manualBrand}
              onChange={(e) => setManualBrand(e.target.value)}
              placeholder="e.g. Lumina Botanicals"
              className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-foreground">Category</label>
            <input
              type="text"
              value={manualCategory}
              onChange={(e) => setManualCategory(e.target.value)}
              placeholder="e.g. Beauty & Personal Care"
              className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-semibold text-foreground">Key Differentiating Features & Notes</label>
          <input
            type="text"
            value={manualFeatures}
            onChange={(e) => setManualFeatures(e.target.value)}
            placeholder="e.g. Recycled glass bottle, UV-protective tint, travel-safe leakproof dropper"
            className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        <div className="pt-2 flex justify-end">
          <button
            onClick={handleGenerate}
            disabled={loading || (!selectedProductId && !manualTitle.trim())}
            className="px-6 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold shadow-xs transition-colors disabled:opacity-50 flex items-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Generating 15 Packaging Concepts...</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                <span>Generate 15 Packaging Concepts</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* 15 Concepts Output Grid */}
      {concepts.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-foreground flex items-center gap-2">
              <Box className="w-4 h-4 text-primary" />
              <span>15 Packaging Visual Concepts</span>
            </h2>
            <span className="text-xs text-muted-foreground font-medium">
              Click Generate Mockup to render AI packaging visuals
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {concepts.map((c) => {
              const mockup = mockupImages[c.id];
              const isGeneratingMockup = generatingMockupId === c.id;

              return (
                <div
                  key={c.id}
                  className="bg-card rounded-2xl border border-border p-5 shadow-xs flex flex-col justify-between space-y-4 hover:border-primary/40 transition-all group"
                >
                  <div className="space-y-3">
                    {/* Header */}
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary/10 text-primary text-xs font-bold shrink-0">
                          {c.id < 10 ? `0${c.id}` : c.id}
                        </span>
                        <h3 className="text-sm font-bold text-foreground leading-snug">
                          {c.title}
                        </h3>
                      </div>
                    </div>

                    {/* Image Mockup Review (Neutral Backdrop) */}
                    {mockup ? (
                      <div className="image-review-backdrop bg-neutral-backdrop rounded-xl border border-neutral-backdrop-border overflow-hidden aspect-square flex items-center justify-center relative">
                        <img
                          src={mockup}
                          alt={c.title}
                          className="w-full h-full object-contain"
                        />
                      </div>
                    ) : (
                      <div className="image-review-backdrop bg-neutral-backdrop rounded-xl border border-neutral-backdrop-border p-4 flex flex-col items-center justify-center text-center min-h-[140px] space-y-2">
                        <Box className="w-8 h-8 text-muted-foreground/40" />
                        <button
                          onClick={() => handleGenerateMockup(c)}
                          disabled={isGeneratingMockup}
                          className="px-3 py-1.5 rounded-lg bg-surface hover:bg-muted text-foreground text-[11px] font-semibold border border-border shadow-xs transition-colors flex items-center gap-1.5"
                        >
                          {isGeneratingMockup ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-primary" />
                          ) : (
                            <Wand2 className="w-3.5 h-3.5 text-primary" />
                          )}
                          <span>Generate Mockup</span>
                        </button>
                      </div>
                    )}

                    {/* Tags & Colors */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-md bg-surface text-foreground text-[10px] font-semibold border border-border">
                        {c.visual_aesthetic}
                      </span>
                      {c.color_palette && c.color_palette.length > 0 && (
                        <div className="flex items-center gap-1 pl-1">
                          {c.color_palette.map((color, idx) => (
                            <span
                              key={idx}
                              className="w-3.5 h-3.5 rounded-full border border-black/20 shadow-2xs"
                              style={{ backgroundColor: color }}
                              title={color}
                            />
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Form factor */}
                    <div className="text-xs space-y-0.5">
                      <span className="font-semibold text-foreground text-[11px] block">
                        Structure & Materials:
                      </span>
                      <p className="text-muted-foreground text-[11px] leading-relaxed">
                        {c.form_factor}
                      </p>
                    </div>

                    {/* Unboxing */}
                    <div className="text-xs space-y-0.5">
                      <span className="font-semibold text-foreground text-[11px] block">
                        Unboxing Experience:
                      </span>
                      <p className="text-muted-foreground text-[11px] leading-relaxed">
                        {c.unboxing_experience}
                      </p>
                    </div>

                    {/* Rationale */}
                    <div className="text-xs space-y-0.5">
                      <span className="font-semibold text-foreground text-[11px] block">
                        Conversion Rationale:
                      </span>
                      <p className="text-muted-foreground text-[11px] leading-relaxed">
                        {c.design_rationale}
                      </p>
                    </div>
                  </div>

                  {/* Prompt Action */}
                  <div className="pt-3 border-t border-border flex items-center justify-between text-[11px]">
                    <span className="text-muted-foreground">3D Render Prompt</span>
                    <button
                      onClick={() => copyPrompt(c.id, c.image_prompt)}
                      className="inline-flex items-center gap-1 text-primary hover:underline font-semibold"
                    >
                      {copiedId === c.id ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-500" />
                          <span className="text-emerald-500">Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy Prompt</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
