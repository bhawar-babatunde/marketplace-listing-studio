import fs from "fs";
import path from "path";
import crypto from "crypto";
import { z } from "zod";
import sharp from "sharp";
import {
  getListingById,
  getProductById,
  getAssetsByListing,
  createListing,
  createProduct,
  createAsset,
  updateListing,
  getRunById,
  updateRun,
  logAiCall,
  getRunCost,
} from "@/server/db/queries";
import { getBrandProfile } from "@/server/services/brand";
import { generateJSON, generateImage, isMockAI } from "@/server/ai/gemini";

// --- Types & Schemas ---
export type {
  ScaleToolType,
  ScaleTargetInput,
  ScaleRunPayload,
  BeforeAfterComparisonItem,
  RunResultsData,
} from "@/types/scale";
import type {
  ScaleToolType,
  ScaleTargetInput,
  ScaleRunPayload,
  BeforeAfterComparisonItem,
  RunResultsData,
} from "@/types/scale";

export const ScaleSlotAdaptationSchema = z.object({
  slot: z.number().int().min(1).max(7),
  headline: z.string(),
  visual_adaptation: z.string(),
  image_prompt: z.string(),
});

export const ScaleModeResultSchema = z.object({
  scaled_title: z.string(),
  scaled_bullets: z.array(z.string()).min(3).max(5),
  scaled_description: z.string(),
  slot_adaptations: z.array(ScaleSlotAdaptationSchema),
});

export type ScaleModeResult = z.infer<typeof ScaleModeResultSchema>;

// 1. Core Adaptation AI Reasoning via Prompt 6.11
export async function generateScaleAdaptation({
  tool,
  masterListing,
  masterProduct,
  brandProfile,
  target,
  extraInstructions,
  jobId,
}: {
  tool: ScaleToolType;
  masterListing: any;
  masterProduct: any;
  brandProfile: any;
  target: ScaleTargetInput;
  extraInstructions?: string;
  jobId?: string;
}): Promise<ScaleModeResult> {
  // Map tool to prompt 6.11 clone mode
  const modeMap: Record<ScaleToolType, string> = {
    variant: "variant",
    translate: "translate",
    different_product: "catalog",
    steal_the_look: "inspire",
  };
  const mode = modeMap[tool];

  const promptPath = path.resolve(process.cwd(), "server/ai/prompts/6.11_clone_modes.md");
  let promptTemplate = "";
  if (fs.existsSync(promptPath)) {
    promptTemplate = fs.readFileSync(promptPath, "utf-8");
  } else {
    promptTemplate = `Reference (master) images: [attached]. Target product photos: [attached]. Mode: {{mode}}.
variant  -> keep layout, copy structure and style; swap product variant ({{variant_detail}}) and any variant-specific elements.
translate -> keep design; translate all on-image text to {{language}}, adapt units and idioms for {{marketplace}}.
catalog  -> same brand look and story structure; reinterpret for the new product, rewriting copy from the new product's facts.
inspire  -> extract style only (palette, typography feel, composition rhythm) from the reference and apply to the new product and brand; do not copy their logos, text or protected elements.`;
  }

  const prompt = promptTemplate
    .replace("{{mode}}", mode)
    .replace("{{variant_detail}}", target.variantDetail || "New variation")
    .replace("{{language}}", target.language || "Spanish")
    .replace("{{marketplace}}", target.marketplace || "Amazon")
    .replace("{{product_title}}", target.targetProductTitle || masterProduct?.title || "Product")
    .replace(
      "{{product_details}}",
      `Bullets: ${JSON.stringify(target.targetProductBullets || masterProduct?.bulletsJson || [])}\nDescription: ${target.targetProductDescription || masterProduct?.description || ""}`
    )
    .replace("{{brand_profile}}", JSON.stringify(brandProfile || {}))
    .replace("{{extra_instructions}}", extraInstructions || "Maintain conversion focus.");

  if (isMockAI()) {
    // Dynamic mock response based on tool
    if (tool === "variant") {
      const v = target.variantDetail || "Matte Black Finish";
      const baseTitle = masterProduct?.title ? masterProduct.title.split("|")[0].trim() : "Premium Product";
      return {
        scaled_title: `${baseTitle} - ${v}`,
        scaled_bullets: [
          `Special edition ${v} with reinforced scratch-resistant coating.`,
          "Maintains our signature ergonomics and high-pressure leak-free pump.",
          "Easy to clean, durable construction designed for long-term daily use.",
        ],
        scaled_description: `Enjoy all the proven performance of our flagship model, now in sleek ${v}.`,
        slot_adaptations: [
          { slot: 1, headline: `Now in ${v}`, visual_adaptation: `Hero shot featuring the ${v} variant`, image_prompt: `Studio product shot in ${v} finish, pure white background` },
          { slot: 2, headline: "Zero Hand Fatigue", visual_adaptation: `Ergonomic grip highlighted on ${v} model`, image_prompt: `Close-up on ergonomic handle and trigger in ${v}` },
          { slot: 3, headline: "Continuous Pressure Mist", visual_adaptation: "Fine spray output demonstration", image_prompt: "Action spray demonstration with crystal clear droplets" },
          { slot: 4, headline: "Premium Sealed Hardware", visual_adaptation: "Internal seals breakdown", image_prompt: "Hardware engineering view highlighting brass components" },
          { slot: 5, headline: "Tested Against Generics", visual_adaptation: "Comparison vs cheap plastic", image_prompt: "Split view comparison highlighting thicker reservoir wall" },
          { slot: 6, headline: "Ideal Sizing & Capacity", visual_adaptation: "Embossed capacity lines", image_prompt: "Scale reference graphic showing fluid capacity markings" },
          { slot: 7, headline: "Complete Package & Guarantee", visual_adaptation: "Unboxing set layout", image_prompt: "Flat-lay arrangement of contents and guarantee badge" },
        ],
      };
    } else if (tool === "translate") {
      const lang = target.language || "Spanish";
      return {
        scaled_title: `[${lang}] Example Product - Professional Edition`,
        scaled_bullets: [
          `[${lang}] Continuous operation with ergonomic grip.`,
          `[${lang}] Precision adjustable mechanism transitions smoothly.`,
          `[${lang}] Reinforced reservoir with etched measurement scale.`,
        ],
        scaled_description: `[${lang}] The reliable choice for everyday home and commercial utility.`,
        slot_adaptations: [
          { slot: 1, headline: "Pulverización Sin Esfuerzo", visual_adaptation: "Master hero layout with Spanish text", image_prompt: "Hero shot on pure white background" },
          { slot: 2, headline: "Cero Fatiga Manual", visual_adaptation: "Translated trigger lock benefit", image_prompt: "Ergonomic trigger close up" },
          { slot: 3, headline: "Boquilla de Latón Ajustable", visual_adaptation: "Translated brass nozzle callout", image_prompt: "Brass nozzle detail shot" },
          { slot: 4, headline: "Depósito de 2L de Alta Capacidad", visual_adaptation: "Translated volume spec", image_prompt: "Measurement marks on reservoir" },
          { slot: 5, headline: "Por Qué Dura Más", visual_adaptation: "Translated vs generic comparison", image_prompt: "Comparison graphic" },
          { slot: 6, headline: "Dimensiones y Especificaciones", visual_adaptation: "Metric dimension overlay", image_prompt: "Dimensions diagram" },
          { slot: 7, headline: "Garantía de Satisfacción 100%", visual_adaptation: "Translated quality badge", image_prompt: "Package unboxing" },
        ],
      };
    } else if (tool === "different_product") {
      const newTitle = target.targetProductTitle || "Example Product Garden Tool";
      return {
        scaled_title: `${brandProfile?.name || "Premium"} ${newTitle} - Precision Carbon Steel`,
        scaled_bullets: [
          "Ultra-sharp SK-5 high carbon steel blades for clean, healthy plant cuts.",
          "Durable shock-absorbing construction reduces strain during heavy use.",
          "Safety thumb lock ensures effortless one-handed operation and secure storage.",
        ],
        scaled_description: "Professional gardening craftsmanship built to last a lifetime.",
        slot_adaptations: [
          { slot: 1, headline: "Clean Cuts Every Time", visual_adaptation: "Hero shot of new product in brand aesthetic", image_prompt: "Clean white background hero of shears" },
          { slot: 2, headline: "Ultra-Sharp SK-5 Steel", visual_adaptation: "Blade close-up highlighting cutting edge", image_prompt: "Macro view of carbon steel blade" },
          { slot: 3, headline: "Zero Hand Strain", visual_adaptation: "Ergonomic handle demonstration", image_prompt: "Contoured grip demonstration" },
          { slot: 4, headline: "Safety Quick-Lock", visual_adaptation: "Thumb lock mechanism in action", image_prompt: "Thumb latch safety mechanism" },
          { slot: 5, headline: "Built to Outlast Generics", visual_adaptation: "Hardware durability comparison", image_prompt: "Side-by-side durability comparison" },
          { slot: 6, headline: "Exact Cutting Specs", visual_adaptation: "Branch thickness capacity diagram", image_prompt: "Branch cutting capacity guide" },
          { slot: 7, headline: "Lifetime Craftsmanship Guarantee", visual_adaptation: "Brand guarantee seal", image_prompt: "Unboxing presentation with sheath" },
        ],
      };
    } else {
      // Steal the look (inspire)
      const targetTitle = target.targetProductTitle || masterProduct?.title || "Modern Lifestyle Product";
      return {
        scaled_title: `${targetTitle} - Minimalist Nordic Edition`,
        scaled_bullets: [
          "Curated aesthetic with warm neutral tones and clean architectural lines.",
          "Premium tactile feel with matte-touch finish and precision-balanced weight.",
          "Engineered for visual harmony and effortless daily utility in modern spaces.",
        ],
        scaled_description: "Where minimalist design meets functional everyday excellence.",
        slot_adaptations: [
          { slot: 1, headline: "Refined Simplicity", visual_adaptation: "Inspiration style applied: warm lighting, architectural angles", image_prompt: "Product on travertine podium with soft natural sunlight" },
          { slot: 2, headline: "Tactile Matte Craftsmanship", visual_adaptation: "Texture and finish focus in inspired aesthetic", image_prompt: "Macro texture shot with soft warm shadows" },
          { slot: 3, headline: "Thoughtful Proportions", visual_adaptation: "Clean minimal dimension guide", image_prompt: "Editorial studio layout with neutral backdrop" },
          { slot: 4, headline: "Everyday Ease", visual_adaptation: "Modern architectural interior setting", image_prompt: "Warm sunlit lifestyle scene in modern kitchen" },
          { slot: 5, headline: "Uncompromising Quality", visual_adaptation: "Minimal comparison spec breakdown", image_prompt: "Elegant split-tone material comparison" },
          { slot: 6, headline: "Specifications", visual_adaptation: "Editorial typography layout", image_prompt: "Clean geometric flat-lay" },
          { slot: 7, headline: "Complete Collection", visual_adaptation: "Unboxing layout in neutral styling", image_prompt: "Eco-packaging unboxing presentation" },
        ],
      };
    }
  }

  // Live Mode: Invoke Gemini Pro
  const res = await generateJSON<ScaleModeResult>({
    prompt,
    schema: ScaleModeResultSchema,
    jobId,
  });

  return res.data;
}

// 2. Generate Scaled Image for a slot
export async function generateScaledImage({
  slot,
  masterImagePath,
  targetPhotos = [],
  adaptation,
  tool,
  customNote,
}: {
  slot: number;
  masterImagePath?: string;
  targetPhotos?: string[];
  adaptation: { headline: string; visual_adaptation: string; image_prompt: string };
  tool: ScaleToolType;
  customNote?: string;
}): Promise<string> {
  const genDir = path.resolve(process.cwd(), "data/uploads/generated");
  if (!fs.existsSync(genDir)) fs.mkdirSync(genDir, { recursive: true });

  const fileName = `scale_${tool}_slot${slot}_${crypto.randomUUID().slice(0, 8)}.png`;
  const diskPath = path.join(genDir, fileName);

  if (isMockAI()) {
    // Generate a clean mock visual demonstrating before/after adaptation
    const promptSummary = adaptation.image_prompt.slice(0, 60);
    const badgeColor =
      tool === "variant"
        ? "#2563EB"
        : tool === "translate"
        ? "#7C3AED"
        : tool === "different_product"
        ? "#059669"
        : "#D97706";

    const svg = Buffer.from(`
      <svg width="1000" height="1000">
        <rect width="1000" height="1000" fill="#F8FAFC"/>
        <rect x="20" y="20" width="960" height="960" rx="24" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>
        <rect x="40" y="40" width="920" height="60" rx="14" fill="${badgeColor}"/>
        <text x="500" y="78" font-family="sans-serif" font-size="22" font-weight="bold" fill="#FFFFFF" text-anchor="middle">
          Scaled Visual [Slot ${slot}] • ${tool.toUpperCase().replace(/_/g, " ")}
        </text>
        <text x="500" y="470" font-family="sans-serif" font-size="28" font-weight="bold" fill="#1E293B" text-anchor="middle">
          ${adaptation.headline.replace(/</g, "&lt;").replace(/>/g, "&gt;")}
        </text>
        <text x="500" y="520" font-family="sans-serif" font-size="16" fill="#64748B" text-anchor="middle">
          ${adaptation.visual_adaptation.slice(0, 65).replace(/</g, "&lt;").replace(/>/g, "&gt;")}
        </text>
        <rect x="150" y="580" width="700" height="70" rx="12" fill="#F1F5F9"/>
        <text x="500" y="622" font-family="sans-serif" font-size="14" fill="#475569" text-anchor="middle">
          Target Prompt: ${promptSummary.replace(/</g, "&lt;").replace(/>/g, "&gt;")}...
        </text>
      </svg>
    `);

    const imgBuffer = await sharp(svg).png().toBuffer();
    fs.writeFileSync(diskPath, imgBuffer);
    return `/uploads/generated/${fileName}`;
  }

  // Live image generation with master asset as reference image
  const referenceImages: any[] = [];

  if (masterImagePath) {
    const diskMaster = masterImagePath.startsWith("/uploads/")
      ? path.resolve(process.cwd(), "data", masterImagePath.replace(/^\//, ""))
      : path.resolve(process.cwd(), masterImagePath);
    if (fs.existsSync(diskMaster)) {
      referenceImages.push({
        buffer: fs.readFileSync(diskMaster),
        path: masterImagePath,
        mimeType: "image/png",
      });
    }
  }

  if (targetPhotos.length > 0) {
    const p = targetPhotos[0];
    const diskTarget = p.startsWith("/uploads/")
      ? path.resolve(process.cwd(), "data", p.replace(/^\//, ""))
      : path.resolve(process.cwd(), p);
    if (fs.existsSync(diskTarget)) {
      referenceImages.push({
        buffer: fs.readFileSync(diskTarget),
        path: p,
        mimeType: "image/png",
      });
    }
  }

  const fullPrompt = `${adaptation.image_prompt}. Professional commercial e-commerce photography, high resolution, studio lighting, photorealistic. ${customNote ? `Note: ${customNote}.` : ""}`;

  try {
    const genRes = await generateImage({
      prompt: fullPrompt,
      referenceImages: referenceImages.length > 0 ? referenceImages : undefined,
      aspectRatio: "1:1",
      numberOfImages: 1,
    });

    if (genRes.images && genRes.images.length > 0) {
      fs.writeFileSync(diskPath, genRes.images[0]);
      return `/uploads/generated/${fileName}`;
    }
  } catch (err: any) {
    console.warn(`[Scale Image] Image generation fallback for slot ${slot}:`, err.message);
  }

  // Graceful fallback visual card with prompt description
  const svgFallback = Buffer.from(`
    <svg width="1000" height="1000">
      <rect width="1000" height="1000" fill="#F8FAFC"/>
      <rect x="24" y="24" width="952" height="952" rx="20" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>
      <text x="500" y="80" font-family="sans-serif" font-size="22" font-weight="bold" fill="#3B82F6" text-anchor="middle">
        Slot ${slot} • ${adaptation.headline.slice(0, 45).replace(/</g, "&lt;").replace(/>/g, "&gt;")}
      </text>
      <text x="500" y="480" font-family="sans-serif" font-size="24" font-weight="bold" fill="#1E293B" text-anchor="middle">
        ${adaptation.visual_adaptation.slice(0, 50).replace(/</g, "&lt;").replace(/>/g, "&gt;")}
      </text>
      <rect x="100" y="550" width="800" height="90" rx="12" fill="#F1F5F9"/>
      <text x="500" y="602" font-family="sans-serif" font-size="14" fill="#64748B" text-anchor="middle">
        ${adaptation.image_prompt.slice(0, 80).replace(/</g, "&lt;").replace(/>/g, "&gt;")}...
      </text>
    </svg>
  `);
  const fbBuffer = await sharp(svgFallback).png().toBuffer();
  fs.writeFileSync(diskPath, fbBuffer);
  return `/uploads/generated/${fileName}`;
}

// 3. Complete Scale Run Pipeline Execution (Job Handler)
export async function executeScaleRun({
  runId,
  jobId,
  updateProgress,
}: {
  runId: string;
  jobId?: string;
  updateProgress?: (progress: number) => Promise<any>;
}): Promise<RunResultsData> {
  const run = await getRunById(runId);
  if (!run) throw new Error(`Run [${runId}] not found`);

  await updateRun(runId, { status: "running", progress: 5 });

  const payload: Partial<ScaleRunPayload> = run.targetJson ? JSON.parse(run.targetJson) : {};
  const tool = (payload.tool || run.tool) as ScaleToolType;
  const masterListingId = payload.masterListingId || run.masterListingId;
  if (!masterListingId) throw new Error("No master listing ID provided for scale run");
  const targets = payload.targets || [];
  const extraInstructions = payload.extraInstructions;

  const masterListing = await getListingById(masterListingId);
  if (!masterListing) throw new Error(`Master listing [${masterListingId}] not found`);

  const masterProduct = masterListing.productId ? await getProductById(masterListing.productId) : null;
  const brandProfile = masterProduct?.brandId ? await getBrandProfile(masterProduct.brandId) : null;
  const masterAssets = await getAssetsByListing(masterListingId);

  let masterCopy: any = {};
  try {
    if (masterListing.copyJson) masterCopy = JSON.parse(masterListing.copyJson);
  } catch {}

  const createdListingIds: string[] = [];
  const comparisons: RunResultsData["comparisons"] = [];

  const totalTargets = targets.length > 0 ? targets.length : 1;

  for (let tIdx = 0; tIdx < targets.length; tIdx++) {
    const target = targets[tIdx];
    const targetBaseProgress = 10 + Math.round((tIdx / totalTargets) * 80);

    if (updateProgress) await updateProgress(targetBaseProgress);

    // 1. Generate text adaptation & slot briefs
    const adaptation = await generateScaleAdaptation({
      tool,
      masterListing,
      masterProduct,
      brandProfile,
      target,
      extraInstructions,
      jobId,
    });

    // 2. Create Target Product & Listing
    let targetProductId = target.targetProductId;
    if (!targetProductId) {
      const newProduct = await createProduct({
        title: adaptation.scaled_title,
        brandId: masterProduct?.brandId || null,
        category: masterProduct?.category || "",
        price: masterProduct?.price || "",
        bulletsJson: JSON.stringify(adaptation.scaled_bullets),
        description: adaptation.scaled_description,
        sourceImagesJson: JSON.stringify(target.targetPhotos || []),
      });
      targetProductId = newProduct.id;
    }

    const targetPlatform = masterListing.platform || "amazon";
    const targetMarketplace = target.marketplace || masterListing.marketplace || "US";
    const targetLanguage = target.language || masterListing.language || "en";

    const newListing = await createListing({
      productId: targetProductId,
      platform: targetPlatform,
      marketplace: targetMarketplace,
      language: targetLanguage,
      status: "completed",
      copyJson: JSON.stringify({
        title: adaptation.scaled_title,
        bullets: adaptation.scaled_bullets,
        description: adaptation.scaled_description,
      }),
      strategyJson: JSON.stringify({
        strategy: {
          customer: `Target audience for ${adaptation.scaled_title}`,
          slots: adaptation.slot_adaptations,
        },
      }),
    });

    createdListingIds.push(newListing.id);

    // 3. Generate Visual Assets for each adapted slot
    const slotComparisons: BeforeAfterComparisonItem[] = [];

    for (const slotAdaptation of adaptation.slot_adaptations) {
      const slotNum = slotAdaptation.slot;
      const masterAsset = masterAssets.find((a) => a.slot === slotNum && a.isSelected) || masterAssets.find((a) => a.slot === slotNum);

      let masterHeadline = "";
      try {
        if (masterListing.strategyJson) {
          const strat = JSON.parse(masterListing.strategyJson);
          masterHeadline = strat.strategy?.slots?.find((s: any) => s.slot === slotNum)?.headline || "";
        }
      } catch {}

      const scaledImagePath = await generateScaledImage({
        slot: slotNum,
        masterImagePath: masterAsset?.imagePath || undefined,
        targetPhotos: target.targetPhotos || [],
        adaptation: slotAdaptation,
        tool,
      });

      // Save new asset linked to target listing
      await createAsset({
        listingId: newListing.id,
        slot: slotNum,
        variantIndex: 0,
        isSelected: true,
        role: "action",
        source: "gemini_api",
        prompt: slotAdaptation.image_prompt,
        imagePath: scaledImagePath,
        version: 1,
      });

      slotComparisons.push({
        slot: slotNum,
        beforeHeadline: masterHeadline || `Master Slot ${slotNum}`,
        beforeImagePath: masterAsset?.imagePath || undefined,
        afterHeadline: slotAdaptation.headline,
        afterImagePath: scaledImagePath,
        adaptationNote: slotAdaptation.visual_adaptation,
      });
    }

    comparisons.push({
      targetIndex: tIdx + 1,
      targetLabel: target.variantDetail || target.language || target.targetProductTitle || `Variation ${tIdx + 1}`,
      targetListingId: newListing.id,
      beforeTitle: masterProduct?.title || "Master Product",
      afterTitle: adaptation.scaled_title,
      beforeBullets: (masterProduct?.bulletsJson ? JSON.parse(masterProduct.bulletsJson) : masterCopy?.bullets) || [],
      afterBullets: adaptation.scaled_bullets,
      beforeDescription: masterProduct?.description || masterCopy?.description || "",
      afterDescription: adaptation.scaled_description,
      slots: slotComparisons,
    });
  }

  if (updateProgress) await updateProgress(100);

  const resultsData: RunResultsData = {
    tool,
    masterListingId,
    masterTitle: masterProduct?.title || "Master Listing",
    createdListingIds,
    totalVariantsCount: createdListingIds.length,
    comparisons,
  };

  await updateRun(runId, {
    status: "completed",
    progress: 100,
    resultsJson: JSON.stringify(resultsData),
    cost: (await getRunCost(runId)) || createdListingIds.length * 0.15,
    finishedAt: new Date().toISOString(),
  });

  return resultsData;
}
