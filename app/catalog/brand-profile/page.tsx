"use client";

import React, { useState, useEffect } from "react";
import { useAppShell } from "@/components/layout/app-shell-context";
import { FileDropzone } from "@/components/ui/file-dropzone";
import {
  Award,
  Palette,
  Type,
  Ban,
  ShieldCheck,
  FileText,
  Upload,
  Sparkles,
  Check,
  Plus,
  Trash2,
  ExternalLink,
  Loader2,
  Image as ImageIcon,
  CheckCircle2,
  X,
  FileUp,
} from "lucide-react";
import { ExtractedBrandData, ExtractedColor } from "@/server/services/brand";

export default function BrandProfilePage() {
  const { brands, activeBrandId, setActiveBrandId, refreshBrands } = useAppShell();

  // Form state
  const [name, setName] = useState("");
  const [tagline, setTagline] = useState("");
  const [logoPath, setLogoPath] = useState<string | null>(null);
  const [colors, setColors] = useState<Array<{ hex: string; name: string }>>([
    { hex: "#D65A31", name: "Burnt Orange" },
    { hex: "#1F2937", name: "Charcoal" },
    { hex: "#FDF1EC", name: "Soft Linen" },
  ]);
  const [fonts, setFonts] = useState({ heading: "Inter", body: "Inter" });
  const [voiceNotes, setVoiceNotes] = useState("");
  const [doNotSay, setDoNotSay] = useState<string[]>([
    "#1",
    "best seller",
    "miracle cure",
    "cheap",
  ]);
  const [allowedClaims, setAllowedClaims] = useState<string[]>([
    "Cruelty Free Certified",
    "BPA Free",
  ]);
  const [logoRules, setLogoRules] = useState("");
  const [photographyStyle, setPhotographyStyle] = useState("");
  const [guidelinesPdfPath, setGuidelinesPdfPath] = useState<string | null>(null);
  const [referenceImages, setReferenceImages] = useState<string[]>([]);

  // UI state
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [newColorHex, setNewColorHex] = useState("#2563EB");
  const [newColorName, setNewColorName] = useState("");
  const [newDoNotSay, setNewDoNotSay] = useState("");
  const [newClaim, setNewClaim] = useState("");

  // PDF Extraction & Review State
  const [extractingPdf, setExtractingPdf] = useState(false);
  const [extractedData, setExtractedData] = useState<ExtractedBrandData | null>(null);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [reviewApplyMode, setReviewApplyMode] = useState<"overwrite" | "fill_empty">("overwrite");
  const [selectedLogoId, setSelectedLogoId] = useState<string | null>(null);

  // Load active brand data
  useEffect(() => {
    if (!activeBrandId) return;

    setLoading(true);
    fetch(`/api/brands/${activeBrandId}`)
      .then((res) => res.json())
      .then((brand) => {
        if (brand && !brand.error) {
          setName(brand.name || "");
          setTagline(brand.tagline || "");
          setLogoPath(brand.logoPath || null);

          try {
            if (brand.colorsJson) {
              const parsed = JSON.parse(brand.colorsJson);
              if (Array.isArray(parsed)) {
                setColors(
                  parsed.map((c: any) =>
                    typeof c === "string" ? { hex: c, name: "Color" } : c
                  )
                );
              }
            }
          } catch {}

          try {
            if (brand.fontsJson) {
              const parsed = JSON.parse(brand.fontsJson);
              if (parsed.heading && parsed.body) setFonts(parsed);
              else if (Array.isArray(parsed))
                setFonts({ heading: parsed[0] || "Inter", body: parsed[1] || "Inter" });
            }
          } catch {}

          setVoiceNotes(brand.voiceNotes || "");

          try {
            if (brand.doNotSayJson) {
              const parsed = JSON.parse(brand.doNotSayJson);
              if (Array.isArray(parsed)) setDoNotSay(parsed);
            }
          } catch {}

          try {
            if (brand.certificationsJson) {
              const parsed = JSON.parse(brand.certificationsJson);
              if (Array.isArray(parsed)) setAllowedClaims(parsed);
            }
          } catch {}

          setLogoRules(brand.logoRules || "");
          setPhotographyStyle(brand.photographyStyle || "");
          setGuidelinesPdfPath(brand.guidelinesPdfPath || null);

          try {
            if (brand.referenceImagesJson) {
              const parsed = JSON.parse(brand.referenceImagesJson);
              if (Array.isArray(parsed)) setReferenceImages(parsed);
            }
          } catch {}
        }
      })
      .catch((err) => console.error("Failed to load brand:", err))
      .finally(() => setLoading(false));
  }, [activeBrandId]);

  // Save Brand Profile
  const handleSaveProfile = async () => {
    if (!activeBrandId) return;
    setSaving(true);
    setSaveSuccess(false);

    try {
      const payload = {
        name,
        tagline,
        logoPath,
        colorsJson: colors,
        fontsJson: fonts,
        voiceNotes,
        doNotSayJson: doNotSay,
        certificationsJson: allowedClaims,
        logoRules,
        photographyStyle,
        guidelinesPdfPath,
        referenceImagesJson: referenceImages,
      };

      const res = await fetch(`/api/brands/${activeBrandId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        setSaveSuccess(true);
        await refreshBrands();
        setTimeout(() => setSaveSuccess(false), 3000);
      } else {
        const data = await res.json();
        alert(data.error || "Failed to save brand profile.");
      }
    } catch (err: any) {
      alert("Error saving: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  // PDF Guidelines Upload handler
  const handlePdfUpload = async (files: File[]) => {
    if (files.length === 0) return;
    const file = files[0];

    setExtractingPdf(true);
    try {
      const formData = new FormData();
      formData.append("pdf", file);

      const res = await fetch("/api/brands/extract-pdf", {
        method: "POST",
        body: formData,
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to parse PDF guidelines");
      }

      setExtractedData(json.data);
      if (json.data.extractedImages && json.data.extractedImages.length > 0) {
        setSelectedLogoId(json.data.extractedImages[0].id);
      }
      setShowReviewModal(true);
    } catch (err: any) {
      alert(err.message || "PDF extraction failed");
    } finally {
      setExtractingPdf(false);
    }
  };

  // Apply extracted PDF fields to current brand profile
  const handleApplyExtractedData = () => {
    if (!extractedData) return;

    const overwrite = reviewApplyMode === "overwrite";

    if (extractedData.name && (overwrite || !name)) setName(extractedData.name);
    if (extractedData.tagline && (overwrite || !tagline)) setTagline(extractedData.tagline);
    if (extractedData.colors && extractedData.colors.length > 0 && (overwrite || colors.length === 0)) {
      setColors(extractedData.colors.map((c) => ({ hex: c.hex, name: c.name })));
    }
    if (extractedData.fonts.heading && (overwrite || !fonts.heading)) {
      setFonts((prev) => ({ ...prev, heading: extractedData.fonts.heading || prev.heading }));
    }
    if (extractedData.fonts.body && (overwrite || !fonts.body)) {
      setFonts((prev) => ({ ...prev, body: extractedData.fonts.body || prev.body }));
    }
    if (extractedData.voiceNotes && (overwrite || !voiceNotes)) setVoiceNotes(extractedData.voiceNotes);
    if (extractedData.doNotSay && extractedData.doNotSay.length > 0) {
      setDoNotSay((prev) => (overwrite ? extractedData.doNotSay : Array.from(new Set([...prev, ...extractedData.doNotSay]))));
    }
    if (extractedData.allowedClaims && extractedData.allowedClaims.length > 0) {
      setAllowedClaims((prev) => (overwrite ? extractedData.allowedClaims : Array.from(new Set([...prev, ...extractedData.allowedClaims]))));
    }
    if (extractedData.logoRules && (overwrite || !logoRules)) setLogoRules(extractedData.logoRules);
    if (extractedData.photographyStyle && (overwrite || !photographyStyle)) setPhotographyStyle(extractedData.photographyStyle);
    if (extractedData.pdfPath) setGuidelinesPdfPath(extractedData.pdfPath);

    // Apply chosen logo and save remaining images to reference images
    if (extractedData.extractedImages && extractedData.extractedImages.length > 0) {
      const chosenLogo = extractedData.extractedImages.find((img) => img.id === selectedLogoId) || extractedData.extractedImages[0];
      if (chosenLogo && (overwrite || !logoPath)) {
        setLogoPath(chosenLogo.url);
      }
      const otherImages = extractedData.extractedImages
        .filter((img) => img.id !== chosenLogo?.id)
        .map((img) => img.url);
      if (otherImages.length > 0) {
        setReferenceImages((prev) => Array.from(new Set([...prev, ...otherImages])));
      }
    }

    setShowReviewModal(false);
    alert("Brand guidelines applied! Click 'Save Changes' to commit to database.");
  };

  // Logo upload via FileDropzone
  const handleLogoUpload = async (files: File[]) => {
    if (files.length === 0) return;
    try {
      const formData = new FormData();
      formData.append("file", files[0]);
      formData.append("folder", "logos");

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (res.ok && data.url) {
        setLogoPath(data.url);
      }
    } catch (err: any) {
      alert("Logo upload failed: " + err.message);
    }
  };

  // Reference images upload via FileDropzone
  const handleReferenceImagesUpload = async (files: File[]) => {
    if (files.length === 0) return;
    try {
      const formData = new FormData();
      files.forEach((f) => formData.append("file", f));
      formData.append("folder", "references");

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (res.ok && data.files) {
        const newUrls = data.files.map((f: any) => f.url);
        setReferenceImages((prev) => [...prev, ...newUrls]);
      }
    } catch (err: any) {
      alert("Reference images upload failed: " + err.message);
    }
  };

  const handleAddColor = () => {
    if (newColorHex && !colors.some((c) => c.hex.toLowerCase() === newColorHex.toLowerCase())) {
      setColors([...colors, { hex: newColorHex, name: newColorName.trim() || "Brand Color" }]);
      setNewColorName("");
    }
  };

  const handleRemoveColor = (hex: string) => {
    setColors(colors.filter((c) => c.hex !== hex));
  };

  const handleAddDoNotSay = () => {
    if (newDoNotSay.trim() && !doNotSay.includes(newDoNotSay.trim())) {
      setDoNotSay([...doNotSay, newDoNotSay.trim()]);
      setNewDoNotSay("");
    }
  };

  const handleAddClaim = () => {
    if (newClaim.trim() && !allowedClaims.includes(newClaim.trim())) {
      setAllowedClaims([...allowedClaims, newClaim.trim()]);
      setNewClaim("");
    }
  };

  return (
    <div className="space-y-8 max-w-6xl mx-auto pb-16">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-primary/10 text-primary uppercase tracking-wider">
              Brand Profile
            </span>
            <span className="text-xs text-muted-foreground">• Active Brand: {name || "Select Brand"}</span>
          </div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight mt-1">
            Brand Identity & Compliance Guardrails
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Store colors, typography, voice notes, and approved claims so all generated listings stay on-brand.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleSaveProfile}
            disabled={saving || loading}
            className="flex items-center gap-2 px-6 py-2.5 rounded-full bg-primary hover:bg-primary-hover text-primary-foreground text-sm font-semibold transition-all shadow-xs disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : saveSuccess ? (
              <Check className="w-4 h-4" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>{saving ? "Saving..." : saveSuccess ? "Saved!" : "Save Changes"}</span>
          </button>
        </div>
      </div>

      {/* Prominent PDF Guidelines Dropzone */}
      <div className="bg-card border border-primary/20 rounded-3xl p-6 shadow-xs">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <FileUp className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-bold text-foreground">
                Import from Brand Identity Guidelines (PDF)
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5 max-w-xl leading-relaxed">
                Gemini reads your PDF directly, extracting official colors, Google fonts, tone of voice, forbidden words, and certifications.
              </p>
            </div>
          </div>

          {guidelinesPdfPath && (
            <a
              href={guidelinesPdfPath}
              target="_blank"
              rel="noreferrer"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-card border border-border text-foreground hover:text-primary transition-colors shadow-2xs"
            >
              <FileText className="w-3.5 h-3.5 text-primary" />
              <span>View Attached PDF</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>

        <FileDropzone
          accept="application/pdf, .pdf"
          multiple={false}
          maxSizeMb={50}
          label="Drop your brand guidelines PDF here to auto-fill"
          sublabel="Extracts brand name, color hexes, typography, tone of voice, claims & logo rules"
          onFilesChange={handlePdfUpload}
          disabled={extractingPdf}
        />

        {extractingPdf && (
          <div className="mt-3 p-3.5 rounded-2xl bg-primary/10 border border-primary/20 text-xs text-primary flex items-center gap-2.5 animate-pulse">
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
            <span>Analyzing brand identity PDF with Gemini model... This takes ~5-10 seconds.</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left 2 Cols: Form Sections */}
        <div className="lg:col-span-2 space-y-6">
          {/* 1. Core Identity & Logo */}
          <div className="bg-card rounded-3xl p-6 border border-border shadow-xs space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-border">
              <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold text-xs">
                1
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground">Brand Basics & Logo</h3>
                <p className="text-xs text-muted-foreground">Core brand naming and official logo asset</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-muted-foreground">Brand Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Example Brand"
                  className="w-full px-4 py-2.5 rounded-2xl border border-border bg-card text-foreground text-sm focus:outline-none focus:border-primary"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-muted-foreground">Tagline / Slogan</label>
                <input
                  type="text"
                  value={tagline}
                  onChange={(e) => setTagline(e.target.value)}
                  placeholder="e.g. Pure Botanical Radiance"
                  className="w-full px-4 py-2.5 rounded-2xl border border-border bg-card text-foreground text-sm focus:outline-none focus:border-primary"
                />
              </div>
            </div>

            {/* Logo Upload using FileDropzone */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-muted-foreground">Brand Logo</label>
              {logoPath ? (
                <div className="flex items-center gap-4 p-3 rounded-2xl bg-muted/60 border border-border">
                  <div className="w-16 h-16 rounded-xl image-review-backdrop border border-neutral-backdrop-border p-1 flex items-center justify-center overflow-hidden shrink-0 shadow-2xs">
                    <img src={logoPath} alt="Brand Logo" className="max-w-full max-h-full object-contain" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-semibold text-foreground truncate">Logo Uploaded</p>
                    <span className="text-[11px] text-muted-foreground truncate block">{logoPath}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setLogoPath(null)}
                    className="p-2 rounded-full hover:bg-muted text-muted-foreground hover:text-destructive transition-colors"
                    title="Remove logo"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <FileDropzone
                  accept="image/png, image/jpeg, image/svg+xml, image/webp"
                  multiple={false}
                  maxSizeMb={5}
                  label="Drop brand logo here, click to browse, or paste image"
                  sublabel="Recommended: Transparent PNG or SVG (minimum 500x500px)"
                  onFilesChange={handleLogoUpload}
                />
              )}
            </div>
          </div>

          {/* 2. Color Palette & Typography */}
          <div className="bg-card rounded-3xl p-6 border border-border shadow-xs space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-border">
              <div className="w-8 h-8 rounded-xl bg-accent text-accent-foreground flex items-center justify-center font-bold text-xs border border-border">
                2
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground">Color Palette & Fonts</h3>
                <p className="text-xs text-muted-foreground">Hex colors and preloaded Google Font families</p>
              </div>
            </div>

            {/* Colors */}
            <div className="space-y-3">
              <label className="block text-xs font-semibold text-muted-foreground">Brand Colors (Hex)</label>
              <div className="flex flex-wrap gap-2.5">
                {colors.map((c) => (
                  <div
                    key={c.hex}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-border bg-card shadow-2xs text-xs font-medium text-foreground"
                  >
                    <span
                      className="w-4 h-4 rounded-full border border-black/10 shadow-2xs shrink-0"
                      style={{ backgroundColor: c.hex }}
                    />
                    <span className="font-mono">{c.hex}</span>
                    <span className="text-muted-foreground text-[10px]">({c.name})</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveColor(c.hex)}
                      className="text-muted-foreground hover:text-destructive transition-colors ml-1"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Add Color Row */}
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="color"
                  value={newColorHex}
                  onChange={(e) => setNewColorHex(e.target.value)}
                  className="w-9 h-9 rounded-full border border-border cursor-pointer p-0.5 shrink-0 bg-card"
                  title="Pick color"
                />
                <input
                  type="text"
                  value={newColorHex}
                  onChange={(e) => setNewColorHex(e.target.value)}
                  placeholder="#HEX"
                  className="w-24 px-3 py-2 rounded-xl border border-border bg-card text-foreground text-xs font-mono"
                />
                <input
                  type="text"
                  value={newColorName}
                  onChange={(e) => setNewColorName(e.target.value)}
                  placeholder="Color name (optional)"
                  className="w-44 px-3 py-2 rounded-xl border border-border bg-card text-foreground text-xs"
                />
                <button
                  type="button"
                  onClick={handleAddColor}
                  className="px-3.5 py-2 rounded-xl bg-muted hover:bg-primary hover:text-primary-foreground text-xs font-semibold text-foreground transition-colors border border-border"
                >
                  Add Color
                </button>
              </div>
            </div>

            {/* Fonts */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-border">
              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-muted-foreground">Heading Google Font</label>
                <input
                  type="text"
                  value={fonts.heading}
                  onChange={(e) => setFonts({ ...fonts, heading: e.target.value })}
                  placeholder="e.g. Montserrat, Inter, Playfair Display"
                  className="w-full px-4 py-2.5 rounded-2xl border border-border bg-card text-foreground text-sm focus:outline-none focus:border-primary font-mono"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-semibold text-muted-foreground">Body Google Font</label>
                <input
                  type="text"
                  value={fonts.body}
                  onChange={(e) => setFonts({ ...fonts, body: e.target.value })}
                  placeholder="e.g. Inter, Open Sans, Roboto"
                  className="w-full px-4 py-2.5 rounded-2xl border border-border bg-card text-foreground text-sm focus:outline-none focus:border-primary font-mono"
                />
              </div>
            </div>
          </div>

          {/* 3. Tone of Voice & Guardrails */}
          <div className="bg-card rounded-3xl p-6 border border-border shadow-xs space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-border">
              <div className="w-8 h-8 rounded-xl bg-destructive/10 text-destructive flex items-center justify-center font-bold text-xs">
                3
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground">Voice & Claims Guardrails</h3>
                <p className="text-xs text-muted-foreground">Prevent listing suppression and enforce approved claims</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-muted-foreground">Voice & Tone Notes</label>
              <textarea
                rows={3}
                value={voiceNotes}
                onChange={(e) => setVoiceNotes(e.target.value)}
                placeholder="e.g. Authoritative, scientific yet warm and accessible. Emphasize organic botanicals."
                className="w-full px-4 py-2.5 rounded-2xl border border-border bg-card text-foreground text-sm focus:outline-none focus:border-primary leading-relaxed"
              />
            </div>

            {/* Do Not Say list */}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-destructive flex items-center gap-1.5">
                <Ban className="w-3.5 h-3.5" />
                <span>Do Not Say (Forbidden Words & False Superlatives)</span>
              </label>
              <div className="flex flex-wrap gap-2">
                {doNotSay.map((word) => (
                  <span
                    key={word}
                    className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-destructive/10 text-destructive text-xs font-medium border border-destructive/20"
                  >
                    <span>{word}</span>
                    <button
                      type="button"
                      onClick={() => setDoNotSay(doNotSay.filter((w) => w !== word))}
                      className="hover:opacity-75"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={newDoNotSay}
                  onChange={(e) => setNewDoNotSay(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleAddDoNotSay())}
                  placeholder="Add banned word or phrase..."
                  className="flex-1 px-3.5 py-2 rounded-xl border border-border bg-card text-foreground text-xs focus:outline-none focus:border-destructive"
                />
                <button
                  type="button"
                  onClick={handleAddDoNotSay}
                  className="px-4 py-2 rounded-xl bg-destructive/10 text-destructive hover:bg-destructive/20 text-xs font-semibold transition-colors"
                >
                  Add
                </button>
              </div>
            </div>

            {/* Allowed Certifications & Claims */}
            <div className="space-y-2 pt-2 border-t border-border">
              <label className="block text-xs font-semibold text-success flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Allowed Claims & Real Certifications (Whitelist)</span>
              </label>
              <div className="flex flex-wrap gap-2">
                {allowedClaims.map((claim) => (
                  <span
                    key={claim}
                    className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-success/10 text-success text-xs font-medium border border-success/20"
                  >
                    <span>{claim}</span>
                    <button
                      type="button"
                      onClick={() => setAllowedClaims(allowedClaims.filter((c) => c !== claim))}
                      className="hover:opacity-75"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="text"
                  value={newClaim}
                  onChange={(e) => setNewClaim(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), handleAddClaim())}
                  placeholder="e.g. USDA Organic, Cruelty Free, ISO 9001..."
                  className="flex-1 px-3.5 py-2 rounded-xl border border-border bg-card text-foreground text-xs focus:outline-none focus:border-success"
                />
                <button
                  type="button"
                  onClick={handleAddClaim}
                  className="px-4 py-2 rounded-xl bg-success/10 text-success hover:bg-success/20 text-xs font-semibold transition-colors"
                >
                  Add
                </button>
              </div>
            </div>
          </div>

          {/* 4. Brand Reference Images Area (using FileDropzone) */}
          <div className="bg-card rounded-3xl p-6 border border-border shadow-xs space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-border">
              <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold text-xs">
                4
              </div>
              <div>
                <h3 className="text-base font-bold text-foreground">Brand Reference Images</h3>
                <p className="text-xs text-muted-foreground">Extra logos, photography guidelines, textures, and style inspirations</p>
              </div>
            </div>

            <FileDropzone
              accept="image/png, image/jpeg, image/webp"
              multiple={true}
              maxFiles={10}
              maxSizeMb={10}
              label="Drop brand reference images, style guides, or product shots"
              sublabel="These images guide visual tone, textures, and background compositions"
              onFilesChange={handleReferenceImagesUpload}
            />

            {referenceImages.length > 0 && (
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-3 pt-2">
                {referenceImages.map((url, i) => (
                  <div key={i} className="relative rounded-2xl overflow-hidden border border-neutral-backdrop-border image-review-backdrop aspect-square group shadow-2xs">
                    <img src={url} alt={`Reference ${i}`} className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => setReferenceImages(referenceImages.filter((_, idx) => idx !== i))}
                      className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/60 hover:bg-black text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Col: Live Preview Card */}
        <div className="space-y-6">
          <div className="sticky top-20 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                Live Brand Card Preview
              </span>
              <span className="text-[10px] font-mono bg-muted px-2 py-0.5 rounded-full text-muted-foreground border border-border">
                getBrandProfile()
              </span>
            </div>

            {/* The Live Card */}
            <div className="bg-card rounded-3xl p-6 border border-border shadow-xs space-y-5">
              {/* Card Header */}
              <div className="flex items-center gap-3.5">
                {logoPath ? (
                  <div className="w-14 h-14 rounded-2xl border border-neutral-backdrop-border image-review-backdrop p-1.5 flex items-center justify-center shadow-xs overflow-hidden shrink-0">
                    <img src={logoPath} alt={name} className="max-w-full max-h-full object-contain" />
                  </div>
                ) : (
                  <div
                    className="w-14 h-14 rounded-2xl text-white flex items-center justify-center font-bold text-xl shadow-xs shrink-0"
                    style={{ backgroundColor: colors[0]?.hex || "#D65A31" }}
                  >
                    {(name || "B").charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <h3 className="font-bold text-foreground text-lg leading-tight truncate">
                    {name || "Brand Name"}
                  </h3>
                  <p className="text-xs text-muted-foreground truncate mt-0.5">
                    {tagline || "Brand Tagline or Core Value"}
                  </p>
                </div>
              </div>

              {/* Color Bar */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                  Color Identity
                </span>
                <div className="h-6 rounded-xl overflow-hidden flex shadow-2xs border border-border">
                  {colors.map((c, idx) => (
                    <div
                      key={idx}
                      className="h-full flex-1 transition-all hover:opacity-90"
                      style={{ backgroundColor: c.hex }}
                      title={`${c.name}: ${c.hex}`}
                    />
                  ))}
                </div>
                <div className="flex justify-between text-[10px] font-mono text-muted-foreground px-1">
                  <span>{colors[0]?.hex || "#D65A31"}</span>
                  <span>{colors[1]?.hex || "#1F2937"}</span>
                </div>
              </div>

              {/* Typography Preview */}
              <div className="p-3.5 rounded-2xl bg-muted/50 border border-border space-y-1">
                <div className="flex items-center justify-between text-[11px] text-muted-foreground font-semibold">
                  <span>Fonts</span>
                  <span className="font-mono text-[10px]">{fonts.heading} / {fonts.body}</span>
                </div>
                <p className="text-sm font-bold text-foreground">Headline Sample</p>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Clean conversion body copy optimized for Amazon listing readability.
                </p>
              </div>

              {/* Voice Notes */}
              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                  Voice & Tone
                </span>
                <p className="text-xs text-foreground italic bg-muted/40 border border-border p-3 rounded-2xl leading-relaxed">
                  "{voiceNotes || "Warm, direct, brand-conscious e-commerce tone."}"
                </p>
              </div>

              {/* Certifications Badge Cloud */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wider block">
                  Approved Claims ({allowedClaims.length})
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {allowedClaims.slice(0, 4).map((c) => (
                    <span
                      key={c}
                      className="px-2.5 py-0.5 rounded-full bg-success/10 text-success text-[10px] font-semibold border border-success/20"
                    >
                      {c}
                    </span>
                  ))}
                  {allowedClaims.length > 4 && (
                    <span className="text-[10px] text-muted-foreground self-center">
                      +{allowedClaims.length - 4} more
                    </span>
                  )}
                </div>
              </div>

              {/* Guardrails count */}
              <div className="pt-3 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
                <span>Guardrails Active:</span>
                <span className="font-semibold text-destructive">{doNotSay.length} Banned Phrases</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* PDF Extraction Review Modal */}
      {showReviewModal && extractedData && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto animate-in fade-in-50 duration-150">
          <div className="bg-card rounded-3xl p-6 sm:p-8 max-w-2xl w-full shadow-2xl border border-border my-8 space-y-6">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-foreground">
                    Review Extracted Brand Guidelines
                  </h3>
                  <p className="text-xs text-muted-foreground">Source: {extractedData.pdfFileName}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowReviewModal(false)}
                className="w-8 h-8 rounded-full hover:bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Extracted Fields Review */}
            <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-1">
              {/* Brand Name & Tagline */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-2xl bg-muted/40 border border-border">
                  <span className="text-[10px] font-bold uppercase text-muted-foreground">Brand Name</span>
                  <p className="text-sm font-semibold text-foreground mt-0.5">
                    {extractedData.name || <span className="text-muted-foreground italic">Not found</span>}
                  </p>
                </div>
                <div className="p-3 rounded-2xl bg-muted/40 border border-border">
                  <span className="text-[10px] font-bold uppercase text-muted-foreground">Tagline</span>
                  <p className="text-sm font-semibold text-foreground mt-0.5">
                    {extractedData.tagline || <span className="text-muted-foreground italic">Not found</span>}
                  </p>
                </div>
              </div>

              {/* Colors */}
              <div className="p-3.5 rounded-2xl bg-muted/40 border border-border space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase text-muted-foreground">Extracted Colors</span>
                  {extractedData.colorsEstimated && (
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-warning/15 text-warning border border-warning/30">
                      Estimated with sharp
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {extractedData.colors.map((c, i) => (
                    <div key={i} className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-card border border-border text-xs font-mono text-foreground">
                      <span className="w-3.5 h-3.5 rounded-full border border-black/10 shrink-0" style={{ backgroundColor: c.hex }} />
                      <span>{c.hex}</span>
                      <span className="text-[10px] text-muted-foreground">({c.name})</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Fonts */}
              <div className="p-3.5 rounded-2xl bg-muted/40 border border-border flex items-center justify-between">
                <div>
                  <span className="text-[10px] font-bold uppercase text-muted-foreground">Fonts (Google Equivalent)</span>
                  <p className="text-xs font-medium text-foreground mt-0.5">
                    Heading: <span className="font-bold">{extractedData.fonts.heading || "Not specified"}</span> • Body: <span className="font-bold">{extractedData.fonts.body || "Not specified"}</span>
                  </p>
                </div>
              </div>

              {/* Voice & Tone */}
              <div className="p-3.5 rounded-2xl bg-muted/40 border border-border space-y-1">
                <span className="text-[10px] font-bold uppercase text-muted-foreground">Tone of Voice</span>
                <p className="text-xs text-foreground leading-relaxed">
                  {extractedData.voiceNotes || <span className="text-muted-foreground italic">Not found</span>}
                </p>
              </div>

              {/* Claims & Do Not Say */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-2xl bg-success/10 border border-success/20">
                  <span className="text-[10px] font-bold uppercase text-success">Allowed Claims</span>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {extractedData.allowedClaims.length > 0 ? (
                      extractedData.allowedClaims.map((c) => (
                        <span key={c} className="text-[10px] bg-card px-2 py-0.5 rounded-full border border-success/30 text-success">
                          {c}
                        </span>
                      ))
                    ) : (
                      <span className="text-[10px] text-muted-foreground italic">None found</span>
                    )}
                  </div>
                </div>

                <div className="p-3 rounded-2xl bg-destructive/10 border border-destructive/20">
                  <span className="text-[10px] font-bold uppercase text-destructive">Words to Avoid</span>
                  <div className="flex flex-wrap gap-1 mt-1">
                    {extractedData.doNotSay.length > 0 ? (
                      extractedData.doNotSay.map((w) => (
                        <span key={w} className="text-[10px] bg-card px-2 py-0.5 rounded-full border border-destructive/30 text-destructive">
                          {w}
                        </span>
                      ))
                    ) : (
                      <span className="text-[10px] text-muted-foreground italic">None found</span>
                    )}
                  </div>
                </div>
              </div>

              {/* Extracted Images / Logo Selection Gallery */}
              {extractedData.extractedImages && extractedData.extractedImages.length > 0 && (
                <div className="p-3.5 rounded-2xl bg-muted/40 border border-border space-y-2">
                  <span className="text-[10px] font-bold uppercase text-muted-foreground">
                    Select Brand Logo from PDF Images (others saved as references)
                  </span>
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                    {extractedData.extractedImages.map((img) => (
                      <button
                        key={img.id}
                        type="button"
                        onClick={() => setSelectedLogoId(img.id)}
                        className={`relative rounded-xl border p-1 image-review-backdrop aspect-video flex items-center justify-center transition-all ${
                          selectedLogoId === img.id
                            ? "border-primary ring-2 ring-primary/20 shadow-xs"
                            : "border-neutral-backdrop-border hover:border-muted-foreground/40"
                        }`}
                      >
                        <img src={img.url} alt="Extracted asset" className="max-h-full max-w-full object-contain" />
                        {selectedLogoId === img.id && (
                          <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-[9px] font-bold">
                            ✓
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Application Mode Choice & Actions */}
            <div className="pt-4 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="flex items-center gap-4 text-xs text-foreground">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="applyMode"
                    checked={reviewApplyMode === "overwrite"}
                    onChange={() => setReviewApplyMode("overwrite")}
                    className="text-primary focus:ring-primary"
                  />
                  <span>Overwrite all fields</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="applyMode"
                    checked={reviewApplyMode === "fill_empty"}
                    onChange={() => setReviewApplyMode("fill_empty")}
                    className="text-primary focus:ring-primary"
                  />
                  <span>Only fill empty fields</span>
                </label>
              </div>

              <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={() => setShowReviewModal(false)}
                  className="px-4 py-2 rounded-full border border-border hover:bg-muted text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors"
                >
                  Discard
                </button>
                <button
                  type="button"
                  onClick={handleApplyExtractedData}
                  className="px-5 py-2 rounded-full bg-primary hover:bg-primary-hover text-primary-foreground text-xs font-semibold transition-all shadow-xs"
                >
                  Apply to brand
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
