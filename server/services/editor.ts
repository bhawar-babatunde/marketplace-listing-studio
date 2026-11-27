import fs from "fs";
import path from "path";
import crypto from "crypto";
import sharp from "sharp";
import {
  getAssetById,
  updateAsset,
  createAsset,
  getListingById,
  getProductById,
} from "@/server/db/queries";
import { getBrandProfile } from "@/server/services/brand";
import { getCutoutProvider } from "@/server/providers/cutout";
import { generateImage, isMockAI } from "@/server/ai/gemini";

export interface EditorLayer {
  id: string;
  name: string;
  type: "image" | "text";
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
  opacity?: number;
  isLocked?: boolean;
  isHidden?: boolean;
  // Image properties
  src?: string;
  originalSrc?: string;
  isBackground?: boolean;
  // Text properties
  text?: string;
  fontSize?: number;
  fontFamily?: string;
  fill?: string;
  align?: "left" | "center" | "right";
  fontWeight?: "normal" | "bold" | "600" | "700" | "800";
  fontStyle?: "normal" | "italic";
  textDecoration?: string;
  lineHeight?: number;
  letterSpacing?: number;
  stroke?: string;
  strokeWidth?: number;
  shadowColor?: string;
  shadowBlur?: number;
  shadowOffsetX?: number;
  shadowOffsetY?: number;
  backgroundColor?: string;
  padding?: number;
  borderRadius?: number;
}

// 1. Convert to Layers from Slot Strategy & Brand Profile
export async function convertToLayers(assetId: string): Promise<{ layers: EditorLayer[] }> {
  const asset = await getAssetById(assetId);
  if (!asset) throw new Error(`Asset [${assetId}] not found`);

  const listing = asset.listingId ? await getListingById(asset.listingId) : null;
  const product = listing?.productId ? await getProductById(listing.productId) : null;
  const brandProfile = product?.brandId ? await getBrandProfile(product.brandId) : null;

  let strategySlots: any[] = [];
  try {
    if (listing?.strategyJson) {
      const parsed = JSON.parse(listing.strategyJson);
      strategySlots = parsed.strategy?.slots || [];
    }
  } catch {}

  const currentSlot = strategySlots.find((s) => s.slot === asset.slot) || {
    headline: product?.title?.split("|")[0]?.trim() || "Premium Quality & Performance",
    supporting_points: ["Durable Construction", "Easy to Operate", "Satisfaction Guaranteed"],
  };

  const primaryColor = brandProfile?.colors?.[0] || "#D65A31";
  const secondaryColor = brandProfile?.colors?.[1] || "#1A1A1A";
  const primaryFont = (brandProfile?.fonts as any)?.heading || (brandProfile?.fonts as any)?.[0] || "Inter";
  const secondaryFont = (brandProfile?.fonts as any)?.body || (brandProfile?.fonts as any)?.[1] || "Inter";

  const layers: EditorLayer[] = [];

  // Base background image layer
  layers.push({
    id: "layer-bg",
    name: "Background Image",
    type: "image",
    src: asset.imagePath || "",
    x: 0,
    y: 0,
    width: 2000,
    height: 2000,
    rotation: 0,
    opacity: 1,
    isLocked: true,
    isHidden: false,
    isBackground: true,
  });

  // Headline Layer
  const headlineText = currentSlot.headline || "Key Benefit Headline";
  layers.push({
    id: `layer-headline-${Date.now()}`,
    name: "Headline",
    type: "text",
    text: headlineText,
    fontFamily: primaryFont,
    fontSize: 76,
    fontWeight: "bold",
    fill: "#FFFFFF",
    stroke: "#111111",
    strokeWidth: 4,
    shadowColor: "rgba(0,0,0,0.45)",
    shadowBlur: 14,
    shadowOffsetX: 2,
    shadowOffsetY: 4,
    align: "center",
    x: 100,
    y: 120,
    width: 1800,
    height: 140,
    rotation: 0,
    opacity: 1,
    isLocked: false,
    isHidden: false,
  });

  // Supporting Points (Badges / Callouts)
  const supportingPoints: string[] = currentSlot.supporting_points || [];
  const startY = 1600;
  supportingPoints.forEach((point, idx) => {
    const layerY = startY + idx * 110;
    layers.push({
      id: `layer-point-${idx}-${Date.now()}`,
      name: `Point ${idx + 1}: ${point.slice(0, 16)}...`,
      type: "text",
      text: `✓  ${point}`,
      fontFamily: secondaryFont,
      fontSize: 44,
      fontWeight: "bold",
      fill: "#FFFFFF",
      stroke: secondaryColor,
      strokeWidth: 2,
      backgroundColor: primaryColor,
      padding: 18,
      borderRadius: 16,
      shadowColor: "rgba(0,0,0,0.3)",
      shadowBlur: 10,
      shadowOffsetX: 2,
      shadowOffsetY: 3,
      align: "left",
      x: 140,
      y: layerY,
      width: 1720,
      height: 85,
      rotation: 0,
      opacity: 0.95,
      isLocked: false,
      isHidden: false,
    });
  });

  return { layers };
}

// 2. Spot Edit (AI single change, creates new version)
export async function performSpotEdit({
  assetId,
  singleChange,
}: {
  assetId: string;
  singleChange: string;
}) {
  const asset = await getAssetById(assetId);
  if (!asset) throw new Error(`Asset [${assetId}] not found`);

  const listing = asset.listingId ? await getListingById(asset.listingId) : null;
  const product = listing?.productId ? await getProductById(listing.productId) : null;

  // Load Prompt 6.10 template
  const promptPath = path.resolve(process.cwd(), "server/ai/prompts/6.10_spot_edit.md");
  let promptTemplate = "Edit the provided image. Change ONLY: {{single_change}}.\nKeep everything else pixel-identical: product, layout, text, colors, lighting, background.";
  if (fs.existsSync(promptPath)) {
    promptTemplate = fs.readFileSync(promptPath, "utf-8");
  }

  const composedPrompt = promptTemplate.replace("{{single_change}}", singleChange.trim());

  // Find local file for source image
  let sourceImagePath = asset.imagePath;
  let sourceBuffer: Buffer | null = null;

  if (sourceImagePath) {
    let diskPath = sourceImagePath.startsWith("/")
      ? path.resolve(process.cwd(), "data", sourceImagePath.replace(/^\//, ""))
      : path.resolve(process.cwd(), sourceImagePath);

    // If sourceImagePath starts with /uploads, map to data/uploads
    if (sourceImagePath.startsWith("/uploads/")) {
      diskPath = path.resolve(process.cwd(), "data", sourceImagePath.replace(/^\//, ""));
    }

    if (fs.existsSync(diskPath)) {
      sourceBuffer = fs.readFileSync(diskPath);
    }
  }

  let resultBuffer: Buffer;
  let modelUsed = "gemini-imagen";

  if (isMockAI() || !sourceBuffer) {
    // Mock AI mode: generate edited image variation
    const baseImg = sourceBuffer
      ? sharp(sourceBuffer)
      : sharp({
          create: {
            width: 1000,
            height: 1000,
            channels: 4,
            background: { r: 240, g: 240, b: 242, alpha: 1 },
          },
        });

    // Add visual watermark indicating Spot Edit change
    const svgOverlay = Buffer.from(`
      <svg width="1000" height="1000">
        <rect x="20" y="20" width="960" height="70" rx="12" fill="#D65A31" opacity="0.9" />
        <text x="500" y="65" font-family="sans-serif" font-size="26" font-weight="bold" fill="#ffffff" text-anchor="middle">
          Spot Edit: ${singleChange.replace(/</g, "&lt;").replace(/>/g, "&gt;")}
        </text>
      </svg>
    `);

    resultBuffer = await baseImg
      .composite([{ input: svgOverlay, top: 0, left: 0 }])
      .png()
      .toBuffer();
    modelUsed = "mock-spot-edit";
  } else {
    // Live AI mode: invoke generateImage
    const genRes = await generateImage({
      prompt: composedPrompt,
      referenceImages: [
        {
          buffer: sourceBuffer,
          mimeType: "image/png",
        },
      ],
      aspectRatio: "1:1",
      numberOfImages: 1,
    });

    if (genRes.images && genRes.images.length > 0) {
      resultBuffer = genRes.images[0];
      modelUsed = genRes.modelUsed || "imagen-3.0";
    } else {
      throw new Error("Spot edit did not return an image from AI provider.");
    }
  }

  // Save to data/uploads/generated
  const genDir = path.resolve(process.cwd(), "data/uploads/generated");
  if (!fs.existsSync(genDir)) {
    fs.mkdirSync(genDir, { recursive: true });
  }

  const newVersion = (asset.version || 1) + 1;
  const fileName = `listing_${asset.listingId}_slot${asset.slot}_v${newVersion}_spot_${crypto.randomUUID().slice(0, 8)}.png`;
  const targetFilePath = path.join(genDir, fileName);
  fs.writeFileSync(targetFilePath, resultBuffer);

  const publicImagePath = `/uploads/generated/${fileName}`;

  if (!asset.listingId) {
    throw new Error(`Asset [${asset.id}] does not have an associated listing.`);
  }

  // Create new version asset row
  const newAsset = await createAsset({
    listingId: asset.listingId,
    slot: asset.slot,
    variantIndex: asset.variantIndex || 0,
    isSelected: true,
    role: asset.role,
    source: "gemini_api",
    prompt: composedPrompt,
    imagePath: publicImagePath,
    layersJson: asset.layersJson,
    version: newVersion,
    parentAssetId: asset.id,
    model: modelUsed,
    cost: 0.03,
  });

  return newAsset;
}

// 3. Background Removal for Product Images (Pluggable Cutout Provider)
export async function performBackgroundRemoval({
  imagePath,
  imageBase64,
}: {
  imagePath?: string;
  imageBase64?: string;
}): Promise<{ cutoutPath: string; originalPath?: string }> {
  let buffer: Buffer | null = null;

  if (imageBase64) {
    const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, "");
    buffer = Buffer.from(base64Data, "base64");
  } else if (imagePath) {
    let diskPath = imagePath.startsWith("/")
      ? path.resolve(process.cwd(), "data", imagePath.replace(/^\//, ""))
      : path.resolve(process.cwd(), imagePath);

    if (imagePath.startsWith("/uploads/")) {
      diskPath = path.resolve(process.cwd(), "data", imagePath.replace(/^\//, ""));
    }

    if (fs.existsSync(diskPath)) {
      buffer = fs.readFileSync(diskPath);
    }
  }

  if (!buffer) {
    throw new Error("Could not find or load image buffer for background removal.");
  }

  const cutoutProvider = getCutoutProvider();
  const cutoutBuffer = await cutoutProvider.removeBackground(buffer, "image/png");

  // Save cutout to data/uploads/cutouts
  const cutoutDir = path.resolve(process.cwd(), "data/uploads/cutouts");
  if (!fs.existsSync(cutoutDir)) {
    fs.mkdirSync(cutoutDir, { recursive: true });
  }

  const fileName = `cutout_${crypto.randomUUID().slice(0, 10)}.png`;
  const diskCutoutPath = path.join(cutoutDir, fileName);
  fs.writeFileSync(diskCutoutPath, cutoutBuffer);

  return {
    cutoutPath: `/uploads/cutouts/${fileName}`,
    originalPath: imagePath,
  };
}

// 4. Export PNG at 2000x2000 plus a 1000x1000 copy
export async function exportCanvasImages({
  assetId,
  listingId,
  dataUrl,
}: {
  assetId?: string;
  listingId?: string;
  dataUrl: string;
}): Promise<{
  url2000: string;
  url1000: string;
  path2000: string;
  path1000: string;
  filename2000: string;
  filename1000: string;
}> {
  const base64Data = dataUrl.replace(/^data:image\/\w+;base64,/, "");
  const initialBuffer = Buffer.from(base64Data, "base64");

  // 1. Render/Resize to exactly 2000x2000
  const buffer2000 = await sharp(initialBuffer)
    .resize(2000, 2000, { fit: "contain", background: { r: 255, g: 255, b: 255, alpha: 1 } })
    .png({ quality: 100, compressionLevel: 8 })
    .toBuffer();

  // 2. Render 1000x1000 copy
  const buffer1000 = await sharp(buffer2000)
    .resize(1000, 1000, { fit: "contain" })
    .png({ quality: 95, compressionLevel: 8 })
    .toBuffer();

  const exportDir = path.resolve(process.cwd(), "data/uploads/exports");
  if (!fs.existsSync(exportDir)) {
    fs.mkdirSync(exportDir, { recursive: true });
  }

  const timestamp = Date.now();
  const idPrefix = listingId ? `listing_${listingId}` : assetId ? `asset_${assetId}` : "canvas";

  const filename2000 = `${idPrefix}_2000x2000_${timestamp}.png`;
  const filename1000 = `${idPrefix}_1000x1000_${timestamp}.png`;

  const diskPath2000 = path.join(exportDir, filename2000);
  const diskPath1000 = path.join(exportDir, filename1000);

  fs.writeFileSync(diskPath2000, buffer2000);
  fs.writeFileSync(diskPath1000, buffer1000);

  return {
    url2000: `/uploads/exports/${filename2000}`,
    url1000: `/uploads/exports/${filename1000}`,
    path2000: diskPath2000,
    path1000: diskPath1000,
    filename2000,
    filename1000,
  };
}
