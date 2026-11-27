"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Palette,
  ArrowLeft,
  ArrowRight,
  Maximize2,
  Sparkles,
  Layers,
  Layout,
  Plus,
  Sliders,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface CanvasPreset {
  id: string;
  name: string;
  width: number;
  height: number;
  aspectRatio: string;
  category: "amazon_main" | "infographic" | "aplus" | "mobile" | "custom";
  description: string;
  recommendedFor: string;
}

const PRESETS: CanvasPreset[] = [
  {
    id: "amazon_main_2000",
    name: "Amazon Main Hero Image",
    width: 2000,
    height: 2000,
    aspectRatio: "1:1 Square",
    category: "amazon_main",
    description: "Standard Amazon main hero requirement: 2000x2000 px with pure white background guidelines.",
    recommendedFor: "Catalog Main Slot (CTR)",
  },
  {
    id: "amazon_info_2000",
    name: "Amazon Infographic & Feature Card",
    width: 2000,
    height: 2000,
    aspectRatio: "1:1 Square",
    category: "infographic",
    description: "High-resolution secondary gallery slot for benefit callouts, dimensions, and social proof.",
    recommendedFor: "Gallery Slots 2 through 7",
  },
  {
    id: "aplus_premium_hero",
    name: "A+ Premium Full-Width Hero",
    width: 1464,
    height: 600,
    aspectRatio: "2.44:1 Panoramic",
    category: "aplus",
    description: "High-impact brand story banner spanning across desktop and responsive mobile A+ modules.",
    recommendedFor: "Premium A+ Module 1",
  },
  {
    id: "aplus_standard_banner",
    name: "A+ Standard Company Banner",
    width: 970,
    height: 300,
    aspectRatio: "3.23:1 Banner",
    category: "aplus",
    description: "Standard Amazon A+ header banner format for company logo and value propositions.",
    recommendedFor: "Standard A+ Brand Header",
  },
  {
    id: "mobile_carousel_card",
    name: "Mobile Carousel Highlight",
    width: 600,
    height: 450,
    aspectRatio: "4:3 Landscape",
    category: "mobile",
    description: "Optimized for mobile Amazon carousel cards and swipeable product highlights.",
    recommendedFor: "Mobile-First Conversion",
  },
];

export default function ProjectsPage() {
  const router = useRouter();
  const [customWidth, setCustomWidth] = useState(1500);
  const [customHeight, setCustomHeight] = useState(1500);

  const openEditorWithPreset = (width: number, height: number, presetName: string) => {
    // Open editor
    router.push(`/editor?canvasW=${width}&canvasH=${height}&preset=${encodeURIComponent(presetName)}`);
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
        <span className="text-foreground font-semibold">Projects</span>
      </div>

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight flex items-center gap-2.5">
            <Palette className="w-6 h-6 text-primary" />
            <span>Projects</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Create blank-canvas e-commerce design projects using the Konva layers editor.
          </p>
        </div>

        <Link
          href="/editor"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold shadow-xs transition-colors self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Open Blank Editor</span>
        </Link>
      </div>

      {/* Presets Grid */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-bold text-foreground flex items-center gap-2">
            <Layout className="w-4 h-4 text-primary" />
            <span>Standard Canvas Presets</span>
          </h2>
          <span className="text-xs text-muted-foreground font-medium">
            Pre-configured dimensions for Amazon listings & A+ Content
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {PRESETS.map((preset) => (
            <div
              key={preset.id}
              className="bg-card rounded-2xl border border-border p-5 shadow-xs flex flex-col justify-between space-y-4 hover:border-primary/40 transition-all group"
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-bold text-foreground group-hover:text-primary transition-colors">
                    {preset.name}
                  </h3>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-primary/10 text-primary shrink-0">
                    {preset.aspectRatio}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                  <span className="px-2 py-0.5 rounded bg-surface border border-border text-foreground font-mono">
                    {preset.width} × {preset.height} px
                  </span>
                  <span>•</span>
                  <span>{preset.recommendedFor}</span>
                </div>

                <p className="text-xs text-muted-foreground leading-relaxed">
                  {preset.description}
                </p>
              </div>

              <div className="pt-3 border-t border-border flex items-center justify-between">
                <span className="text-[11px] text-muted-foreground font-medium">
                  Konva Layers Ready
                </span>
                <button
                  onClick={() => openEditorWithPreset(preset.width, preset.height, preset.name)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface hover:bg-muted text-foreground text-xs font-semibold border border-border transition-colors group-hover:border-primary/40"
                >
                  <span>Launch Canvas</span>
                  <ArrowRight className="w-3.5 h-3.5 text-primary transition-transform group-hover:translate-x-0.5" />
                </button>
              </div>
            </div>
          ))}

          {/* Custom Canvas Card */}
          <div className="bg-card rounded-2xl border border-dashed border-border p-5 shadow-xs flex flex-col justify-between space-y-4 hover:border-primary/40 transition-all">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-bold text-foreground">Custom Dimensions</h3>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-muted text-muted-foreground">
                  Custom
                </span>
              </div>

              <p className="text-xs text-muted-foreground">
                Define bespoke width and height for standalone creative banners, social cards, or print assets.
              </p>

              <div className="grid grid-cols-2 gap-2 pt-1">
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-muted-foreground">Width (px)</label>
                  <input
                    type="number"
                    value={customWidth}
                    onChange={(e) => setCustomWidth(Number(e.target.value) || 1000)}
                    min={200}
                    max={5000}
                    className="w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-foreground font-mono focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[11px] font-semibold text-muted-foreground">Height (px)</label>
                  <input
                    type="number"
                    value={customHeight}
                    onChange={(e) => setCustomHeight(Number(e.target.value) || 1000)}
                    min={200}
                    max={5000}
                    className="w-full rounded-lg border border-border bg-surface px-2.5 py-1.5 text-xs text-foreground font-mono focus:outline-none focus:ring-1 focus:ring-primary"
                  />
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-border flex justify-end">
              <button
                onClick={() => openEditorWithPreset(customWidth, customHeight, "Custom Canvas")}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-primary hover:bg-primary/90 text-primary-foreground text-xs font-semibold transition-colors"
              >
                <span>Launch Custom</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
