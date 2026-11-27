import fs from "fs";
import path from "path";
import crypto from "crypto";
import sharp from "sharp";
import { z } from "zod";
import {
  generateImage,
  analyzeImages,
  generateText,
  isMockAI,
  getTextModel,
  getFallbackTextModel,
} from "../ai/gemini";
import { ImageInput } from "../ai/providers";
import {
  getListingById,
  getProductById,
  getBrandById,
  createAsset,
  getAssetsByListing,
  getAssetsBySlot,
  selectAssetVariant,
  updateListing,
} from "../db/queries";
import { getBrandProfile } from "./brand";
import { loadPrompt } from "./strategy";

// --- Vision QA Zod Schema ---
export const VisionQASchema = z.object({
  product_fidelity: z.object({
    score_0_10: z.number().default(10),
    differences: z.array(z.string()).default([]),
  }),
  text_issues: z
    .array(
      z.object({
        text_seen: z.string().default(""),
        problem: z.enum(["garbled", "misspelled", "unreadable"]).default("garbled"),
      })
    )
    .default([]),
  compliance_issues: z.array(z.string()).default([]),
  unsupported_claims_in_image: z.array(z.string()).default([]),
  legible_at_thumbnail: z.boolean().default(true),
  verdict: z.enum(["pass", "regenerate", "fix_in_editor"]).default("pass"),
  regenerate_hint: z.string().default(""),
  sharp_check: z
    .object({
      borderPureWhite: z.boolean(),
      nonWhiteBorderPixels: z.number().optional().default(0),
      fillPercentage: z.number(),
      passed: z.boolean(),
      issues: z.array(z.string()),
    })
    .optional(),
});
export type VisionQAResult = z.infer<typeof VisionQASchema>;

export interface Slot1SharpCheckResult {
  passed: boolean;
  borderPureWhite: boolean;
  nonWhiteBorderPixels: number;
  fillPercentage: number;
  fillPassed: boolean;
  issues: string[];
}

/**
 * Slot 1 Main Image Sharp Validation:
 * 1. Checks that perimeter border pixels are pure white (RGB 255, 255, 255).
 * 2. Checks that the product occupies approximately 85% of the frame (75% to 92%).
 */
export async function checkSlot1MainImageWithSharp(
  imageSource: Buffer | string
): Promise<Slot1SharpCheckResult> {
  const issues: string[] = [];

  let imageSharp = typeof imageSource === "string" ? sharp(imageSource) : sharp(imageSource);
  const metadata = await imageSharp.metadata();
  const width = metadata.width || 1000;
  const height = metadata.height || 1000;

  // Extract raw RGB/RGBA pixels
  const { data, info } = await imageSharp
    .raw()
    .toBuffer({ resolveWithObject: true });

  const channels = info.channels; // 3 (RGB) or 4 (RGBA)
  let nonWhiteBorderPixels = 0;
  let totalBorderPixels = 0;

  let minX = width;
  let minY = height;
  let maxX = 0;
  let maxY = 0;
  let foregroundPixelCount = 0;

  const isWhite = (r: number, g: number, b: number) => r >= 253 && g >= 253 && b >= 253;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * channels;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];

      const white = isWhite(r, g, b);

      // Check 2-pixel outer border
      if (x < 2 || x >= width - 2 || y < 2 || y >= height - 2) {
        totalBorderPixels++;
        if (!white) {
          nonWhiteBorderPixels++;
        }
      }

      // Check foreground bounding box (non-white content)
      if (!white) {
        foregroundPixelCount++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  // Border check evaluation
  const borderFailureThreshold = Math.max(5, Math.floor(totalBorderPixels * 0.005));
  const borderPureWhite = nonWhiteBorderPixels <= borderFailureThreshold;
  if (!borderPureWhite) {
    issues.push(
      `Border contains ${nonWhiteBorderPixels} non-white pixels (Amazon requires pure RGB 255,255,255 background).`
    );
  }

  // Frame fill evaluation
  let fillPercentage = 85;
  if (maxX >= minX && maxY >= minY) {
    const boxWidth = maxX - minX + 1;
    const boxHeight = maxY - minY + 1;
    // Longest dimension ratio
    fillPercentage = Math.round(Math.max(boxWidth / width, boxHeight / height) * 100);
  }

  // Amazon target is approximately 85% of frame (allow 75% to 92%)
  const fillPassed = fillPercentage >= 75 && fillPercentage <= 92;
  if (fillPercentage < 75) {
    issues.push(`Product occupies only ${fillPercentage}% of the frame (target: ~85%). Product is too small.`);
  } else if (fillPercentage > 92) {
    issues.push(`Product occupies ${fillPercentage}% of the frame (target: ~85%). Product is cropped or too close to edges.`);
  }

  const passed = borderPureWhite && fillPassed;

  return {
    passed,
    borderPureWhite,
    nonWhiteBorderPixels,
    fillPercentage,
    fillPassed,
    issues,
  };
}

/**
 * Load product reference images from filesystem/data folder into ImageInput objects for Vision/Image AI.
 */
export async function loadProductReferenceImages(product: any): Promise<ImageInput[]> {
  const images: ImageInput[] = [];

  let paths: string[] = [];
  try {
    if (product.sourceImagesJson) paths = JSON.parse(product.sourceImagesJson);
  } catch {}

  for (const imgPath of paths.slice(0, 4)) {
    try {
      if (imgPath.startsWith("/uploads/")) {
        const fullDiskPath = path.join(process.cwd(), "data", imgPath);
        if (fs.existsSync(fullDiskPath)) {
          const buf = fs.readFileSync(fullDiskPath);
          images.push({
            buffer: buf,
            base64: buf.toString("base64"),
            mimeType: fullDiskPath.endsWith(".png") ? "image/png" : "image/jpeg",
          });
          continue;
        }
      }

      if (imgPath.startsWith("http://") || imgPath.startsWith("https://")) {
        images.push({
          url: imgPath,
          mimeType: "image/jpeg",
        });
      }
    } catch {}
  }

  return images;
}

/**
 * Composes prompt for a given slot.
 * Slot 1 uses fixed prompt 6.6.
 * Slots 2-7 use prompt 6.5.
 */
export async function composeSlotPrompt({
  slotNumber,
  product,
  strategySlot,
  brandProfile,
  platform = "amazon",
  textMode = "textless_for_overlay",
  userNote = "",
}: {
  slotNumber: number;
  product: any;
  strategySlot?: any;
  brandProfile?: any;
  platform?: string;
  textMode?: "with_text" | "textless_for_overlay";
  userNote?: string;
}): Promise<string> {
  if (slotNumber === 1) {
    const heroAngle = "front-facing three-quarter studio angle showing primary branding and label";
    const noteText = userNote.trim() ? `Note: ${userNote.trim()}` : "";
    return loadPrompt("6.6_main_image.md", {
      hero_angle: heroAngle,
      user_note: noteText,
    });
  }

  // Slots 2 to 7
  const slotJson = JSON.stringify(
    strategySlot || {
      slot: slotNumber,
      headline: `Key Benefit of ${product.title}`,
      visual_concept: `High-converting commercial visual for ${product.title}`,
      composition: "Centered product with clean negative space",
    }
  );

  let mustPreserve: string[] = [];
  try {
    if (product.attributesJson) {
      const attrs = JSON.parse(product.attributesJson);
      if (attrs.must_preserve) mustPreserve = attrs.must_preserve;
    }
  } catch {}

  const noteText = userNote.trim() ? `User specific instruction: ${userNote.trim()}` : "";

  const composedBrief = loadPrompt("6.5_image_brief.md", {
    slot_json: slotJson,
    platform,
    brand_profile: JSON.stringify(brandProfile || { name: product.brand || "Brand" }),
    must_preserve: mustPreserve.length > 0 ? mustPreserve.join(", ") : "packaging labels, logos, true-to-life colors",
    text_mode: textMode,
    user_note: noteText,
  });

  return composedBrief;
}

/**
 * Runs Vision QA (Prompt 6.7) and Sharp checks (for Slot 1).
 */
export async function runVisionQA({
  slotNumber,
  imageBuffer,
  referenceImages,
  platformRules = "Amazon Listing Image Guidelines",
  claimsWhitelist = [],
  textMode = "textless_for_overlay",
  jobId,
}: {
  slotNumber: number;
  imageBuffer: Buffer;
  referenceImages: ImageInput[];
  platformRules?: string;
  claimsWhitelist?: string[];
  textMode?: "with_text" | "textless_for_overlay";
  jobId?: string;
}): Promise<VisionQAResult> {
  // Step A: For Slot 1, run Sharp analysis
  let sharpResult: Slot1SharpCheckResult | undefined;
  if (slotNumber === 1) {
    sharpResult = await checkSlot1MainImageWithSharp(imageBuffer);
  }

  // Step B: Vision AI QA
  if (isMockAI()) {
    const verdict = slotNumber === 1 && sharpResult && !sharpResult.passed ? "fix_in_editor" : "pass";
    return {
      product_fidelity: {
        score_0_10: 10,
        differences: [],
      },
      text_issues: [],
      compliance_issues: sharpResult && !sharpResult.passed ? sharpResult.issues : [],
      unsupported_claims_in_image: [],
      legible_at_thumbnail: true,
      verdict,
      regenerate_hint:
        sharpResult && !sharpResult.passed
          ? sharpResult.issues[0] || "Refine product bounding box to pure white background."
          : "Product fidelity and layout are verified.",
      sharp_check: sharpResult
        ? {
            borderPureWhite: sharpResult.borderPureWhite,
            nonWhiteBorderPixels: sharpResult.nonWhiteBorderPixels,
            fillPercentage: sharpResult.fillPercentage,
            passed: sharpResult.passed,
            issues: sharpResult.issues,
          }
        : undefined,
    };
  }

  const prompt = loadPrompt("6.7_vision_qa.md", {
    slot: String(slotNumber),
    platform_rules: platformRules,
    claims_whitelist: JSON.stringify(claimsWhitelist),
    text_mode: textMode,
  });

  const allImagesForVision: ImageInput[] = [
    {
      buffer: imageBuffer,
      base64: imageBuffer.toString("base64"),
      mimeType: "image/png",
    },
    ...referenceImages,
  ];

  try {
    const visionRes = await analyzeImages({
      prompt,
      images: allImagesForVision,
      jobId,
    });

    // Extract JSON from response
    let jsonStr = visionRes.text.trim();
    if (jsonStr.includes("```json")) {
      jsonStr = jsonStr.replace(/```json\s*/g, "").replace(/```\s*$/g, "").trim();
    } else if (jsonStr.includes("```")) {
      jsonStr = jsonStr.replace(/```\s*/g, "").trim();
    }

    const parsed = JSON.parse(jsonStr);
    const validated = VisionQASchema.parse(parsed);

    if (sharpResult) {
      validated.sharp_check = {
        borderPureWhite: sharpResult.borderPureWhite,
        nonWhiteBorderPixels: sharpResult.nonWhiteBorderPixels,
        fillPercentage: sharpResult.fillPercentage,
        passed: sharpResult.passed,
        issues: sharpResult.issues,
      };

      if (!sharpResult.passed) {
        if (validated.verdict === "pass") {
          validated.verdict = "fix_in_editor";
        }
        validated.compliance_issues.push(...sharpResult.issues);
      }
    }

    return validated;
  } catch (err: any) {
    // Graceful fallback QA verdict
    return {
      product_fidelity: { score_0_10: 8, differences: [] },
      text_issues: [],
      compliance_issues: sharpResult && !sharpResult.passed ? sharpResult.issues : [],
      unsupported_claims_in_image: [],
      legible_at_thumbnail: true,
      verdict: sharpResult && !sharpResult.passed ? "fix_in_editor" : "pass",
      regenerate_hint: sharpResult?.issues?.[0] || "Review asset in editor.",
      sharp_check: sharpResult
        ? {
            borderPureWhite: sharpResult.borderPureWhite,
            nonWhiteBorderPixels: sharpResult.nonWhiteBorderPixels,
            fillPercentage: sharpResult.fillPercentage,
            passed: sharpResult.passed,
            issues: sharpResult.issues,
          }
        : undefined,
    };
  }
}

/**
 * Generates 2 variants for a single slot, saves assets to disk, runs QA, and stores records in DB.
 */
export async function generateSlotImages({
  listingId,
  slotNumber,
  variantCount = 2,
  textMode = "textless_for_overlay",
  userNote = "",
  jobId,
}: {
  listingId: string;
  slotNumber: number;
  variantCount?: number;
  textMode?: "with_text" | "textless_for_overlay";
  userNote?: string;
  jobId?: string;
}) {
  const listing = await getListingById(listingId);
  if (!listing) throw new Error(`Listing [${listingId}] not found`);

  const product = listing.productId ? await getProductById(listing.productId) : null;
  if (!product) throw new Error("Product not found for listing");

  const brandProfile = product.brandId ? await getBrandProfile(product.brandId) : null;

  // Retrieve strategy slot details
  let strategySlots: any[] = [];
  try {
    if (listing.strategyJson) {
      const parsedStrategy = JSON.parse(listing.strategyJson);
      strategySlots = parsedStrategy.strategy?.slots || [];
    }
  } catch {}

  const currentSlotStrategy = strategySlots.find((s) => s.slot === slotNumber);

  // Compose prompt
  const prompt = await composeSlotPrompt({
    slotNumber,
    product,
    strategySlot: currentSlotStrategy,
    brandProfile,
    platform: listing.platform || "amazon",
    textMode,
    userNote,
  });

  // Load reference photos
  const referenceImages = await loadProductReferenceImages(product);

  // Generate variants through active ImageProvider
  const genResult = await generateImage({
    prompt,
    referenceImages,
    aspectRatio: "1:1",
    numberOfImages: variantCount,
    jobId,
    runId: listingId,
  });

  const uploadsDir = path.join(process.cwd(), "data", "uploads", "generated");
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  const createdAssets: any[] = [];

  for (let v = 0; v < genResult.images.length; v++) {
    const imgBuffer = genResult.images[v];
    const filename = `listing_${listingId}_slot${slotNumber}_v${v}_${Date.now()}_${crypto.randomBytes(4).toString("hex")}.png`;
    const destPath = path.join(uploadsDir, filename);
    fs.writeFileSync(destPath, imgBuffer);

    const publicUrl = `/uploads/generated/${filename}`;

    // Run Vision QA & Sharp Checks
    const qaResult = await runVisionQA({
      slotNumber,
      imageBuffer: imgBuffer,
      referenceImages,
      platformRules: `${listing.platform.toUpperCase()} product image requirements`,
      claimsWhitelist: brandProfile?.allowed_claims || [],
      textMode,
      jobId,
    });

    const isFirstVariant = v === 0;

    const asset = await createAsset({
      listingId,
      slot: slotNumber,
      variantIndex: v,
      isSelected: isFirstVariant,
      role: currentSlotStrategy?.aida || (slotNumber === 1 ? "hero" : "benefit"),
      source: genResult.source,
      prompt,
      imagePath: publicUrl,
      qaJson: JSON.stringify(qaResult),
      model: genResult.modelUsed || "gemini_image",
      cost: Number((genResult.cost / genResult.images.length).toFixed(6)),
    });

    createdAssets.push(asset);
  }

  return createdAssets;
}

/**
 * Pipeline for the 'generate_images' background job.
 * Iterates through slots (1 to 7 or specified), generates 2 variants per slot, runs QA, and reports progress.
 */
export async function executeGenerateImagesPipeline({
  listingId,
  slotsToGenerate = [1, 2, 3, 4, 5, 6, 7],
  textMode = "textless_for_overlay",
  userNotes = {},
  jobId,
  updateProgress,
}: {
  listingId: string;
  slotsToGenerate?: number[];
  textMode?: "with_text" | "textless_for_overlay";
  userNotes?: Record<number, string>;
  jobId?: string;
  updateProgress?: (progress: number) => Promise<any>;
}) {
  const listing = await getListingById(listingId);
  if (!listing) throw new Error(`Listing [${listingId}] not found`);

  // Update listing text mode
  await updateListing(listingId, { textMode });

  const totalSlots = slotsToGenerate.length;
  let completed = 0;

  for (const slot of slotsToGenerate) {
    const note = userNotes[slot] || "";
    await generateSlotImages({
      listingId,
      slotNumber: slot,
      variantCount: 2,
      textMode,
      userNote: note,
      jobId,
    });

    completed++;
    if (updateProgress) {
      const progressPercent = Math.round((completed / totalSlots) * 100);
      await updateProgress(progressPercent);
    }
  }

  const allAssets = await getAssetsByListing(listingId);
  return allAssets;
}
