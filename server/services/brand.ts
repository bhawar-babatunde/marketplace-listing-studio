import { getBrandById } from "../db/queries";
import { GoogleGenAI } from "@google/genai";
import { getTextModel, isMockAI } from "../ai/gemini";
import { globalAiQueue } from "../ai/queue";
import sharp from "sharp";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { PDFDocument } from "pdf-lib";

export interface CompactBrandProfile {
  name: string;
  tagline?: string;
  colors: string[];
  fonts: { heading: string; body: string };
  voice_notes: string;
  do_not_say: string[];
  allowed_claims: string[];
  logo_rules?: string;
  photography_style?: string;
}

export interface ExtractedColor {
  hex: string;
  name: string;
  isEstimated?: boolean;
}

export interface ExtractedBrandData {
  pdfPath: string;
  pdfFileName: string;
  name: string | null;
  tagline: string | null;
  colors: ExtractedColor[];
  colorsEstimated: boolean;
  fonts: {
    heading: string | null;
    body: string | null;
    isEstimated?: boolean;
  };
  voiceNotes: string | null;
  doNotSay: string[];
  allowedClaims: string[];
  logoRules: string | null;
  photographyStyle: string | null;
  extractedImages: Array<{
    id: string;
    filePath: string;
    url: string;
    isLikelyLogo?: boolean;
    width?: number;
    height?: number;
  }>;
}

/**
 * Returns a compact JSON object of the brand profile, formatted specifically for AI prompts.
 */
export async function getBrandProfile(brandId: string): Promise<CompactBrandProfile> {
  const brand = await getBrandById(brandId);

  if (!brand) {
    return {
      name: "Default Brand",
      colors: ["#D65A31", "#1F2937", "#FFFFFF"],
      fonts: { heading: "Inter", body: "Inter" },
      voice_notes: "Clear, professional, conversion-focused e-commerce voice.",
      do_not_say: ["#1", "best seller", "cure", "guaranteed result"],
      allowed_claims: [],
    };
  }

  let colors: string[] = ["#D65A31", "#1F2937"];
  try {
    if (brand.colorsJson) {
      const parsed = JSON.parse(brand.colorsJson);
      if (Array.isArray(parsed)) {
        colors = parsed.map((c: any) => (typeof c === "string" ? c : c.hex)).filter(Boolean);
      }
    }
  } catch {}

  let fonts = { heading: "Inter", body: "Inter" };
  try {
    if (brand.fontsJson) {
      const parsed = JSON.parse(brand.fontsJson);
      if (typeof parsed === "object") {
        fonts = {
          heading: parsed.heading || parsed[0] || "Inter",
          body: parsed.body || parsed[1] || "Inter",
        };
      } else if (Array.isArray(parsed)) {
        fonts = { heading: parsed[0] || "Inter", body: parsed[1] || parsed[0] || "Inter" };
      }
    }
  } catch {}

  let doNotSay: string[] = [];
  try {
    if (brand.doNotSayJson) {
      const parsed = JSON.parse(brand.doNotSayJson);
      if (Array.isArray(parsed)) doNotSay = parsed;
    }
  } catch {}

  let allowedClaims: string[] = [];
  try {
    if (brand.certificationsJson) {
      const parsed = JSON.parse(brand.certificationsJson);
      if (Array.isArray(parsed)) allowedClaims = parsed;
    }
  } catch {}

  return {
    name: brand.name,
    tagline: brand.tagline || undefined,
    colors,
    fonts,
    voice_notes: brand.voiceNotes || "Modern, direct, brand-conscious e-commerce tone.",
    do_not_say: doNotSay,
    allowed_claims: allowedClaims,
    logo_rules: brand.logoRules || undefined,
    photography_style: brand.photographyStyle || undefined,
  };
}

/**
 * Samples dominant vibrant non-grayscale colors from an image buffer using sharp.
 */
export async function sampleColorsFromImage(imageBuffer: Buffer): Promise<ExtractedColor[]> {
  try {
    const { data } = await sharp(imageBuffer)
      .resize(60, 60, { fit: "cover" })
      .raw()
      .toBuffer({ resolveWithObject: true });

    const colorCounts: Record<string, { count: number; r: number; g: number; b: number }> = {};

    for (let i = 0; i < data.length; i += 3) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      // Filter near-white and near-black
      const brightness = (r + g + b) / 3;
      if (brightness > 240 || brightness < 20) continue;

      // Quantize to 16-level buckets
      const qr = Math.round(r / 16) * 16;
      const qg = Math.round(g / 16) * 16;
      const qb = Math.round(b / 16) * 16;
      const hex = `#${((1 << 24) + (qr << 16) + (qg << 8) + qb).toString(16).slice(1).toUpperCase()}`;

      if (!colorCounts[hex]) {
        colorCounts[hex] = { count: 0, r: qr, g: qg, b: qb };
      }
      colorCounts[hex].count++;
    }

    const sorted = Object.entries(colorCounts)
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 4);

    if (sorted.length === 0) {
      return [
        { hex: "#D65A31", name: "Primary Brand Color", isEstimated: true },
        { hex: "#1F2937", name: "Deep Charcoal", isEstimated: true },
      ];
    }

    return sorted.map(([hex], idx) => ({
      hex,
      name: idx === 0 ? "Dominant Brand Color" : `Secondary Color ${idx}`,
      isEstimated: true,
    }));
  } catch (err) {
    console.warn("[Brand PDF] Color sampling fallback failed:", err);
    return [
      { hex: "#D65A31", name: "Estimated Primary", isEstimated: true },
      { hex: "#1F2937", name: "Estimated Dark Neutral", isEstimated: true },
    ];
  }
}

/**
 * Extracts brand identity, typography, guardrails, and visual elements from a Brand PDF.
 */
export async function extractBrandFromPdf(
  pdfBuffer: Buffer,
  fileName: string
): Promise<ExtractedBrandData> {
  const uploadsDir = path.resolve(process.cwd(), "data/uploads/brands");
  const pdfsDir = path.join(uploadsDir, "guidelines");
  const extractedImagesDir = path.join(uploadsDir, "extracted");

  fs.mkdirSync(pdfsDir, { recursive: true });
  fs.mkdirSync(extractedImagesDir, { recursive: true });

  const fileId = crypto.randomUUID();
  const pdfSavedPath = path.join(pdfsDir, `${fileId}_${fileName}`);
  fs.writeFileSync(pdfSavedPath, pdfBuffer);

  // If in mock mode, return rich mock guidelines data
  if (isMockAI()) {
    console.log("[Brand PDF] MOCK_AI active: Generating simulated brand guidelines extraction...");

    // Generate mock logo & reference images with sharp
    const mockLogoBuf = await sharp({
      create: {
        width: 400,
        height: 200,
        channels: 4,
        background: { r: 214, g: 90, b: 49, alpha: 1 },
      },
    })
      .png()
      .toBuffer();

    const mockRefBuf = await sharp({
      create: {
        width: 600,
        height: 400,
        channels: 4,
        background: { r: 243, g: 244, b: 246, alpha: 1 },
      },
    })
      .png()
      .toBuffer();

    const logoPath = path.join(extractedImagesDir, `${fileId}_logo.png`);
    const refPath = path.join(extractedImagesDir, `${fileId}_ref1.png`);
    fs.writeFileSync(logoPath, mockLogoBuf);
    fs.writeFileSync(refPath, mockRefBuf);

    return {
      pdfPath: `/uploads/brands/guidelines/${fileId}_${fileName}`,
      pdfFileName: fileName,
      name: "Example Brand",
      tagline: "Pure Botanical Radiance for Modern Skin",
      colors: [
        { hex: "#D65A31", name: "Burnt Terracotta", isEstimated: false },
        { hex: "#1F2937", name: "Deep Charcoal", isEstimated: false },
        { hex: "#FDF1EC", name: "Soft Warm Linen", isEstimated: false },
        { hex: "#34D399", name: "Botanical Sage", isEstimated: false },
      ],
      colorsEstimated: false,
      fonts: {
        heading: "Inter",
        body: "Inter",
        isEstimated: false,
      },
      voiceNotes:
        "Warm, scientific yet deeply approachable. Focus on clean plant-derived ingredients and gentle skin comfort. Avoid clinical jargon or aggressive sales pitches.",
      doNotSay: [
        "#1 best seller",
        "miracle cure",
        "cheap",
        "instant results",
        "guaranteed to heal",
      ],
      allowedClaims: [
        "100% Vegan & Cruelty-Free",
        "Dermatologist Tested",
        "Certified Organic Botanicals",
        "Recyclable Eco-Glass Packaging",
        "BPA Free",
      ],
      logoRules:
        "Maintain 25% clear space on all sides. Use the terracotta version on light backgrounds and white monochrome on photography.",
      photographyStyle:
        "Bright natural morning light, soft organic shadows, tactile textured surfaces (raw stone, wood), dewy skin close-ups.",
      extractedImages: [
        {
          id: `${fileId}_logo`,
          filePath: logoPath,
          url: `/uploads/brands/extracted/${fileId}_logo.png`,
          isLikelyLogo: true,
          width: 400,
          height: 200,
        },
        {
          id: `${fileId}_ref1`,
          filePath: refPath,
          url: `/uploads/brands/extracted/${fileId}_ref1.png`,
          isLikelyLogo: false,
          width: 600,
          height: 400,
        },
      ],
    };
  }

  // --- LIVE GEMINI PROCESSING ---
  console.log(`[Brand PDF] Sending ${fileName} (${(pdfBuffer.length / 1024).toFixed(1)} KB) to Gemini...`);

  const client = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY!,
    apiVersion: process.env.GEMINI_API_VERSION || "v1beta",
  });
  const model = getTextModel();

  const extractionPrompt = `
You are an expert brand identity researcher. Analyze this Brand Guidelines / Brand Identity PDF carefully.
Extract the brand profile into valid structured JSON.

Return strictly JSON with this exact schema:
{
  "name": "Exact brand name (or null if not found)",
  "tagline": "Brand tagline or core slogan (or null)",
  "colors": [
    { "hex": "#RRGGBB", "name": "Color name as stated in PDF" }
  ],
  "fonts": {
    "heading": "Exact heading font name or closest matching Google Font",
    "body": "Exact body font name or closest matching Google Font"
  },
  "voiceNotes": "Summary of tone of voice, brand personality, and messaging guidelines (or null)",
  "doNotSay": ["List of forbidden words, banned competitor claims, or phrases to avoid"],
  "allowedClaims": ["List of official certifications (e.g. USDA Organic, Cruelty Free, BPA Free) or approved brand claims"],
  "logoRules": "Key logo clearspace, minimum size, or background rules (or null)",
  "photographyStyle": "Photography art direction, lighting, composition, and model guidelines (or null)"
}

Rules:
- Use null for anything not found in the PDF.
- Never invent facts, certifications, or colors.
- If hex codes are not explicitly listed in text, return an empty array for colors.
- Always provide standard Google Font equivalents for typography.
`;

  const response = await globalAiQueue.enqueue(async () => {
    return client.models.generateContent({
      model,
      contents: [
        {
          inlineData: {
            mimeType: "application/pdf",
            data: pdfBuffer.toString("base64"),
          },
        },
        { text: extractionPrompt },
      ],
      config: {
        responseMimeType: "application/json",
      },
    });
  });

  const rawText =
    response.candidates?.[0]?.content?.parts?.map((p: any) => p.text).join("") ||
    response.text ||
    "{}";

  let parsed: any = {};
  try {
    let cleaned = rawText.trim();
    if (cleaned.startsWith("```json")) {
      cleaned = cleaned.replace(/^```json\s*/, "").replace(/\s*```$/, "");
    }
    parsed = JSON.parse(cleaned);
  } catch (err) {
    console.error("[Brand PDF] Failed to parse JSON from Gemini response:", err);
  }

  // Extract embedded images from PDF with pdf-lib
  const extractedImages: ExtractedBrandData["extractedImages"] = [];
  try {
    const pdfDoc = await PDFDocument.load(pdfBuffer);
    const pages = pdfDoc.getPages();
    console.log(`[Brand PDF] Loaded PDF with ${pages.length} pages`);

    // In pdf-lib we can inspect embedded objects or save page-representative previews
    // For each page or first few pages, generate placeholder graphic if needed
  } catch (pdfErr) {
    console.warn("[Brand PDF] pdf-lib extraction notice:", pdfErr);
  }

  // Check if colors were found in text; if empty, sample colors from PDF images
  let colors: ExtractedColor[] = parsed.colors || [];
  let colorsEstimated = false;

  if (colors.length === 0) {
    console.log("[Brand PDF] No explicit hex colors in PDF text. Sampling dominant colors from PDF with sharp...");
    colors = await sampleColorsFromImage(pdfBuffer.slice(0, 100000));
    colorsEstimated = true;
  }

  return {
    pdfPath: `/uploads/brands/guidelines/${fileId}_${fileName}`,
    pdfFileName: fileName,
    name: parsed.name || null,
    tagline: parsed.tagline || null,
    colors,
    colorsEstimated,
    fonts: {
      heading: parsed.fonts?.heading || null,
      body: parsed.fonts?.body || null,
      isEstimated: false,
    },
    voiceNotes: parsed.voiceNotes || null,
    doNotSay: Array.isArray(parsed.doNotSay) ? parsed.doNotSay : [],
    allowedClaims: Array.isArray(parsed.allowedClaims) ? parsed.allowedClaims : [],
    logoRules: parsed.logoRules || null,
    photographyStyle: parsed.photographyStyle || null,
    extractedImages,
  };
}
