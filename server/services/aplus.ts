import fs from "fs";
import path from "path";
import crypto from "crypto";
import { z } from "zod";
import sharp from "sharp";
import JSZip from "jszip";
import {
  getListingById,
  getProductById,
  getAplusModules,
  getAplusModuleById,
  upsertAplusModule,
  updateAplusModule,
  createAsset,
  getAssetById,
  updateAsset,
} from "@/server/db/queries";
import { getBrandProfile } from "@/server/services/brand";
import { generateJSON, generateImage, isMockAI } from "@/server/ai/gemini";

// --- Types & Zod Schemas ---
export {
  type AplusLayoutType,
  type AplusModuleSizeConfig,
  DEFAULT_APLUS_SIZES,
} from "@/types/aplus";
import { type AplusLayoutType, DEFAULT_APLUS_SIZES } from "@/types/aplus";

export const AplusKeyBenefitItemSchema = z.object({
  title: z.string().describe("Short benefit title <= 4 words"),
  description: z.string().describe("Concise explanation <= 15 words"),
});

export const AplusComparisonRowSchema = z.object({
  feature: z.string().describe("Feature or performance metric"),
  us: z.union([z.string(), z.boolean()]).describe("Our product advantage"),
  generic: z.union([z.string(), z.boolean()]).describe("Generic alternative disadvantage"),
});

export const AplusFaqSpecItemSchema = z.object({
  question_or_spec: z.string().describe("Question or specification attribute"),
  answer_or_value: z.string().describe("Clear answer or verified value"),
});

export const AplusModuleSchema = z.object({
  position: z.number().int().min(1).max(5),
  module_type: z.enum([
    "brand_hero",
    "key_benefits",
    "comparison_chart",
    "lifestyle_story",
    "faq_specs",
  ]),
  title: z.string().describe("Concise module label"),
  headline: z.string().describe("Punchy headline <= 8 words"),
  body: z.string().describe("Benefit-driven body copy <= 40 words"),
  image_brief: z.string().describe("Textless-friendly visual description for image generation"),
  alt_text: z.string().describe("Amazon accessibility alt text <= 100 characters"),
  benefits_list: z.array(AplusKeyBenefitItemSchema).optional(),
  comparison_data: z
    .object({
      our_name: z.string().default("Our Product"),
      rows: z.array(AplusComparisonRowSchema),
    })
    .optional(),
  faq_specs_list: z.array(AplusFaqSpecItemSchema).optional(),
});

export const AplusContentResultSchema = z.object({
  modules: z.array(AplusModuleSchema).length(5),
});

export type AplusModuleData = z.infer<typeof AplusModuleSchema>;

// Helper to count words
export function countWords(str: string): number {
  return (str || "").trim().split(/\s+/).filter(Boolean).length;
}

// 1. Generate 5 A+ Modules Copy & Image Briefs using Prompt 6.8
export async function generateAplusPlan({
  listingId,
  jobId,
}: {
  listingId: string;
  jobId?: string;
}): Promise<AplusModuleData[]> {
  const listing = await getListingById(listingId);
  if (!listing) throw new Error(`Listing [${listingId}] not found`);

  const product = listing.productId ? await getProductById(listing.productId) : null;
  if (!product) throw new Error("No product associated with listing");

  const brandProfile = product.brandId ? await getBrandProfile(product.brandId) : null;

  // Load Prompt 6.8
  const promptPath = path.resolve(process.cwd(), "server/ai/prompts/6.8_aplus_content.md");
  let promptTemplate = "";
  if (fs.existsSync(promptPath)) {
    promptTemplate = fs.readFileSync(promptPath, "utf-8");
  } else {
    promptTemplate = `Create Amazon A+ Content for {{product_title}} using strategy {{strategy_json}} and brand {{brand_profile}}.
Plan 5 modules: (1) brand/hero banner, (2) key benefits row (4 items), (3) comparison chart vs generic alternatives (no competitor names),
(4) lifestyle/usage story, (5) FAQ or specs/guarantee.
For each module return: module_type, headline (<= 8 words), body (<= 40 words), image_brief (textless-friendly), alt_text (<= 100 chars).
Do not repeat the gallery word for word. Use only whitelisted claims.
Return JSON array.`;
  }

  const prompt = promptTemplate
    .replace("{{product_title}}", product.title || "Product")
    .replace("{{strategy_json}}", listing.strategyJson || "{}")
    .replace("{{brand_profile}}", JSON.stringify(brandProfile || {}));

  if (isMockAI()) {
    const shortTitle = product.title?.split("|")[0]?.trim() || "Premium Product";
    const brandName = brandProfile?.name || "Official Brand";

    return [
      {
        position: 1,
        module_type: "brand_hero",
        title: "Brand & Hero Banner",
        headline: `Engineered by ${brandName} for Excellence`,
        body: `Discover thoughtful engineering built for reliability, comfort, and uncompromising daily performance.`,
        image_brief: `Panoramic hero shot of ${shortTitle} centered against a soft architectural gradient background with subtle warm lighting. Clean, pristine, zero text.`,
        alt_text: `${brandName} ${shortTitle} premium hero banner on clean background`,
      },
      {
        position: 2,
        module_type: "key_benefits",
        title: "Key Benefits 4-Item Row",
        headline: `Designed for Effortless Everyday Performance`,
        body: `Experience balanced ergonomics, durable materials, and instant setup right out of the box.`,
        image_brief: `Studio showcase featuring 4 highlighted sections of ${shortTitle} with clean composition and dramatic soft rim lighting.`,
        alt_text: `Four core performance benefits of ${shortTitle}`,
        benefits_list: [
          { title: "Ergonomic Grip", description: "Contoured trigger eliminates hand fatigue during extended sessions." },
          { title: "Leak-Proof Seal", description: "Heavy-duty O-ring seal prevents drips and maintains peak pressure." },
          { title: "Adjustable Nozzle", description: "Smooth twist adjustment transitions from ultrafine mist to steady jet." },
          { title: "Durable Reservoir", description: "Reinforced high-impact material resists daily wear and accidental drops." },
        ],
      },
      {
        position: 3,
        module_type: "comparison_chart",
        title: "Performance Comparison Chart",
        headline: `Why Our Engineering Outperforms Generic Alternatives`,
        body: `Compare the specs and craftsmanship that make our product the dependable choice for your home.`,
        image_brief: `Split comparative composition showcasing premium build components vs flimsy plastic alternatives, high key lighting.`,
        alt_text: `Side-by-side comparison of ${shortTitle} against standard generic alternatives`,
        comparison_data: {
          our_name: `${brandName} ${shortTitle}`,
          rows: [
            { feature: "Continuous Flow Lock", us: "Included (Zero Hand Fatigue)", generic: "Manual Holding Required" },
            { feature: "Nozzle Material", us: "Precision Brass Core", generic: "Brittle Plastic Core" },
            { feature: "Pressure Valve", us: "Automatic Safety Release", generic: "No Safety Relief Valve" },
            { feature: "Tank Thickness", us: "Reinforced 1.8mm Wall", generic: "Standard 0.8mm Thin Shell" },
            { feature: "Warranty Support", us: "Dedicated Customer Care", generic: "No Manufacturer Guarantee" },
          ],
        },
      },
      {
        position: 4,
        module_type: "lifestyle_story",
        title: "Lifestyle & In-Use Story",
        headline: `Seamless Operation in Any Setting`,
        body: `Engineered for versatile daily utility, delivering dependable performance across any household or professional task.`,
        image_brief: `Warm lifestyle scene in a bright sunlit space showing ${shortTitle} in active use with a fine, even water vapor misting out.`,
        alt_text: `${shortTitle} in use during everyday plant care and maintenance`,
      },
      {
        position: 5,
        module_type: "faq_specs",
        title: "Specifications & Confidence Guarantee",
        headline: `Verified Specifications & Satisfaction Guarantee`,
        body: `Every unit is pressure-tested before dispatch to guarantee flawless performance from day one.`,
        image_brief: `Clean technical flat-lay arrangement showing complete product package, dimensions, and authentic brand seal.`,
        alt_text: `Detailed specifications and quality guarantee seal for ${shortTitle}`,
        faq_specs_list: [
          { question_or_spec: "Capacity", answer_or_value: "2.0 Liters (68 fl oz) with embossed measurement lines" },
          { question_or_spec: "Operating Pressure", answer_or_value: "Optimized for high efficiency and consistent output" },
          { question_or_spec: "Operation Modes", answer_or_value: "Stepless adjustable controls for multiple output settings" },
          { question_or_spec: "Compatibility", answer_or_value: "Safe for water, plant fertilizers, and gentle cleaning solutions" },
        ],
      },
    ];
  }

  // Live Mode: Invoke Gemini Pro
  const res = await generateJSON<z.infer<typeof AplusContentResultSchema>>({
    prompt,
    schema: AplusContentResultSchema,
    jobId,
  });

  return res.data.modules;
}

// 2. Generate Image for an A+ Module
export async function generateModuleImage({
  listingId,
  modulePosition,
  imageBrief,
  layoutType = "premium_desktop",
  customWidth,
  customHeight,
  userNote,
}: {
  listingId: string;
  modulePosition: number;
  imageBrief: string;
  layoutType?: AplusLayoutType;
  customWidth?: number;
  customHeight?: number;
  userNote?: string;
}): Promise<{ assetId: string; imagePath: string }> {
  const listing = await getListingById(listingId);
  if (!listing) throw new Error(`Listing [${listingId}] not found`);

  const product = listing.productId ? await getProductById(listing.productId) : null;
  const brandProfile = product?.brandId ? await getBrandProfile(product.brandId) : null;

  // Resolve dimensions
  const defaultSize = DEFAULT_APLUS_SIZES[layoutType][modulePosition] || {
    width: 1464,
    height: 600,
  };
  const targetWidth = customWidth || defaultSize.width;
  const targetHeight = customHeight || defaultSize.height;

  // Reference photos
  let referencePhotos: string[] = [];
  try {
    if (product?.sourceImagesJson) referencePhotos = JSON.parse(product.sourceImagesJson);
  } catch {}

  const fullPrompt = `${imageBrief}. ${userNote ? `Note: ${userNote}.` : ""} Pure high resolution photography, clean background, photorealistic studio lighting, zero text or lettering on image.`;

  let resultBuffer: Buffer;
  let modelUsed = "gemini-imagen";

  if (isMockAI()) {
    // Generate styled placeholder graphic with module info
    const primaryColor = brandProfile?.colors?.[0] || "#D65A31";
    const svgOverlay = Buffer.from(`
      <svg width="${targetWidth}" height="${targetHeight}">
        <rect width="${targetWidth}" height="${targetHeight}" fill="#F4F4F6"/>
        <rect x="20" y="20" width="${targetWidth - 40}" height="${targetHeight - 40}" rx="16" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="2"/>
        <circle cx="${targetWidth / 2}" cy="${targetHeight / 2 - 20}" r="60" fill="${primaryColor}" opacity="0.12"/>
        <text x="${targetWidth / 2}" y="${targetHeight / 2 - 10}" font-family="sans-serif" font-size="28" font-weight="bold" fill="${primaryColor}" text-anchor="middle">
          Module ${modulePosition} Graphic
        </text>
        <text x="${targetWidth / 2}" y="${targetHeight / 2 + 25}" font-family="sans-serif" font-size="16" fill="#64748B" text-anchor="middle">
          ${targetWidth} × ${targetHeight} px (${layoutType.replace(/_/g, " ")})
        </text>
      </svg>
    `);

    resultBuffer = await sharp(svgOverlay).png().toBuffer();
    modelUsed = "mock-aplus-image";
  } else {
    // Live image generation
    const refInputs = referencePhotos.slice(0, 2).map((p) => {
      let diskPath = p.startsWith("/uploads/")
        ? path.resolve(process.cwd(), "data", p.replace(/^\//, ""))
        : path.resolve(process.cwd(), p);
      return {
        buffer: fs.existsSync(diskPath) ? fs.readFileSync(diskPath) : undefined,
        path: p,
        mimeType: "image/png",
      };
    }).filter(r => Boolean(r.buffer));

    const genRes = await generateImage({
      prompt: fullPrompt,
      referenceImages: refInputs.length > 0 ? refInputs : undefined,
      aspectRatio: targetWidth >= targetHeight * 1.5 ? "16:9" : "4:3",
      numberOfImages: 1,
    });

    if (genRes.images && genRes.images.length > 0) {
      resultBuffer = await sharp(genRes.images[0])
        .resize(targetWidth, targetHeight, { fit: "cover" })
        .png()
        .toBuffer();
      modelUsed = genRes.modelUsed || "imagen-3.0";
    } else {
      throw new Error("Failed to generate image for A+ module.");
    }
  }

  // Save image to data/uploads/generated
  const genDir = path.resolve(process.cwd(), "data/uploads/generated");
  if (!fs.existsSync(genDir)) fs.mkdirSync(genDir, { recursive: true });

  const fileName = `listing_${listingId}_aplus_mod${modulePosition}_${crypto.randomUUID().slice(0, 8)}.png`;
  const diskPath = path.join(genDir, fileName);
  fs.writeFileSync(diskPath, resultBuffer);

  const publicPath = `/uploads/generated/${fileName}`;

  // Create Asset linked to module
  const asset = await createAsset({
    listingId,
    slot: 100 + modulePosition, // 101 to 105 for A+ modules
    role: "action",
    source: "gemini_api",
    prompt: fullPrompt,
    imagePath: publicPath,
    model: modelUsed,
    cost: 0.03,
  });

  return {
    assetId: asset.id,
    imagePath: publicPath,
  };
}

// 3. Export All Modules to ZIP (PNGs + copy.txt)
export async function exportAplusZip({
  listingId,
  layoutType = "premium_desktop",
}: {
  listingId: string;
  layoutType?: AplusLayoutType;
}): Promise<{ buffer: Buffer; filename: string }> {
  const listing = await getListingById(listingId);
  if (!listing) throw new Error("Listing not found");

  const product = listing.productId ? await getProductById(listing.productId) : null;
  const modules = await getAplusModules(listingId);

  const zip = new JSZip();

  let masterCopyText = `================================================================================
AMAZON A+ CONTENT EXPORT - COPY & SPECIFICATIONS
Listing ID: ${listing.id}
Product: ${product?.title || "Product"}
Platform: ${listing.platform || "Amazon"}
Layout Format: ${layoutType.toUpperCase().replace(/_/g, " ")}
Date: ${new Date().toLocaleDateString()}
================================================================================
IMPORTANT NOTE:
Always verify required pixel dimensions in Amazon Seller Central A+ Content
Manager for your selected category and layout template before publishing.
================================================================================\n\n`;

  const moduleNames = [
    "01_hero_banner",
    "02_key_benefits",
    "03_comparison_chart",
    "04_lifestyle_story",
    "05_specs_guarantee",
  ];

  for (let i = 0; i < modules.length; i++) {
    const mod = modules[i];
    const pos = mod.position;
    let parsedCopy: AplusModuleData;
    try {
      parsedCopy = JSON.parse(mod.copyJson || "{}");
    } catch {
      continue;
    }

    const modConfig = DEFAULT_APLUS_SIZES[layoutType][pos] || { width: 1464, height: 600 };
    const baseName = moduleNames[pos - 1] || `0${pos}_module`;

    let moduleSpecificCopy = `--------------------------------------------------------------------------------
MODULE ${pos}: ${parsedCopy.title?.toUpperCase() || mod.moduleType.toUpperCase()}
--------------------------------------------------------------------------------
Module Type: ${mod.moduleType}
Target Dimensions: ${modConfig.width} x ${modConfig.height} px
Headline (${countWords(parsedCopy.headline)} words):
${parsedCopy.headline}

Body Copy (${countWords(parsedCopy.body)} words):
${parsedCopy.body}

Amazon Image Alt Text:
${parsedCopy.alt_text}

Image Brief:
${parsedCopy.image_brief}\n`;

    if (parsedCopy.benefits_list && parsedCopy.benefits_list.length > 0) {
      moduleSpecificCopy += `\nKey Benefits List:\n`;
      parsedCopy.benefits_list.forEach((b, idx) => {
        moduleSpecificCopy += `  ${idx + 1}. ${b.title}: ${b.description}\n`;
      });
    }

    if (parsedCopy.comparison_data && parsedCopy.comparison_data.rows) {
      moduleSpecificCopy += `\nComparison Matrix (${parsedCopy.comparison_data.our_name || "Our Product"} vs Generic):\n`;
      parsedCopy.comparison_data.rows.forEach((r) => {
        moduleSpecificCopy += `  • ${r.feature}: [Us: ${r.us}] vs [Generic: ${r.generic}]\n`;
      });
    }

    if (parsedCopy.faq_specs_list && parsedCopy.faq_specs_list.length > 0) {
      moduleSpecificCopy += `\nSpecifications / FAQ:\n`;
      parsedCopy.faq_specs_list.forEach((f) => {
        moduleSpecificCopy += `  • ${f.question_or_spec}: ${f.answer_or_value}\n`;
      });
    }

    moduleSpecificCopy += `\n\n`;

    // Add to master copy text
    masterCopyText += moduleSpecificCopy;

    // Add individual module copy file
    zip.file(`copy/${baseName}_copy.txt`, moduleSpecificCopy);

    // Add module image if present
    if (mod.imageAssetId) {
      const asset = await getAssetById(mod.imageAssetId);
      if (asset?.imagePath) {
        let diskPath = asset.imagePath.startsWith("/uploads/")
          ? path.resolve(process.cwd(), "data", asset.imagePath.replace(/^\//, ""))
          : path.resolve(process.cwd(), asset.imagePath);

        if (fs.existsSync(diskPath)) {
          const imgBuffer = fs.readFileSync(diskPath);
          zip.file(`images/${baseName}.png`, imgBuffer);
        }
      }
    }
  }

  // Add root master copy.txt
  zip.file("copy.txt", masterCopyText);

  const zipBuffer = await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
  const filename = `aplus_content_${product?.asin || listing.id.slice(0, 8)}_${layoutType}.zip`;

  return { buffer: zipBuffer, filename };
}
