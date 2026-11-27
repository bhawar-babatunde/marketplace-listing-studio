import fs from "fs";
import path from "path";
import JSZip from "jszip";
import sharp from "sharp";
import { PDFDocument, rgb, StandardFonts } from "pdf-lib";
import {
  getListingById,
  getProductById,
  getAssetsByListing,
  getAplusModules,
  getAssetById,
} from "../db/queries";
import { getBrandProfile } from "./brand";
import { FullCopyResult, getDisplayTitle } from "./copy-types";

interface ExportFileItem {
  name: string;
  path: string;
  sizeBytes: number;
  type: "image" | "copy" | "pdf" | "json";
}

export interface ListingExportBundleMeta {
  listingId: string;
  asin?: string;
  title: string;
  platform: string;
  marketplace: string;
  imageCount: number;
  aplusCount: number;
  hasCopy: boolean;
  hasStrategy: boolean;
  files: ExportFileItem[];
}

/**
 * Resolve local file buffer from stored asset imagePath
 */
async function resolveImageBuffer(
  imagePath: string | null | undefined,
  fallbackLabel: string,
  width = 2000,
  height = 2000
): Promise<Buffer> {
  if (imagePath) {
    try {
      if (imagePath.startsWith("data:image/")) {
        const base64Data = imagePath.split(",")[1];
        if (base64Data) {
          return Buffer.from(base64Data, "base64");
        }
      }

      // Check public uploads
      const publicPath = path.join(process.cwd(), "public", imagePath.replace(/^\//, ""));
      if (fs.existsSync(publicPath)) {
        return fs.readFileSync(publicPath);
      }

      // Check data root
      const dataRootPath = path.join(process.cwd(), imagePath.replace(/^\//, ""));
      if (fs.existsSync(dataRootPath)) {
        return fs.readFileSync(dataRootPath);
      }

      // Check absolute path
      if (fs.existsSync(imagePath)) {
        return fs.readFileSync(imagePath);
      }
    } catch (e) {
      console.warn(`Could not read image file at ${imagePath}, falling back to generated graphic`);
    }
  }

  // Create crisp SVG / Sharp graphic fallback
  const svg = `
    <svg width="${width}" height="${height}" xmlns="http://www.w3.org/2000/svg">
      <rect width="100%" height="100%" fill="#F8FAFC"/>
      <rect x="40" y="40" width="${width - 80}" height="${height - 80}" rx="24" fill="#FFFFFF" stroke="#E2E8F0" stroke-width="4"/>
      <text x="50%" y="45%" text-anchor="middle" font-family="sans-serif" font-size="${Math.round(width * 0.045)}px" font-weight="bold" fill="#0F172A">
        ${escapeXml(fallbackLabel)}
      </text>
      <text x="50%" y="53%" text-anchor="middle" font-family="sans-serif" font-size="${Math.round(width * 0.02)}px" fill="#64748B">
        Listing Studio Amazon Creative Asset • ${width} × ${height} px
      </text>
    </svg>
  `;

  return sharp(Buffer.from(svg)).png().toBuffer();
}

function escapeXml(unsafe: string): string {
  return unsafe.replace(/[<>&'"]/g, (c) => {
    switch (c) {
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case "&":
        return "&amp;";
      case "'":
        return "&apos;";
      case '"':
        return "&quot;";
      default:
        return c;
    }
  });
}

/**
 * Generate 1-page clean Strategy Summary PDF
 */
async function generateStrategyPdf(data: {
  productTitle: string;
  brandName: string;
  asin?: string;
  platform: string;
  marketplace: string;
  strategy: any;
}): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  // Standard A4: 595.28 x 841.89 points
  const page = pdfDoc.addPage([595.28, 841.89]);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const primaryColor = rgb(0.08, 0.58, 0.42); // Theme emerald accent
  const darkColor = rgb(0.06, 0.09, 0.16);
  const mutedColor = rgb(0.39, 0.45, 0.55);
  const borderColor = rgb(0.88, 0.91, 0.94);
  const cardBg = rgb(0.97, 0.98, 0.99);

  let y = 800;

  // Header Banner
  page.drawText("LISTING STUDIO • CONVERSION STRATEGY SUMMARY", {
    x: 40,
    y,
    size: 9,
    font: fontBold,
    color: primaryColor,
  });

  y -= 22;
  const safeTitle = data.productTitle.slice(0, 68);
  page.drawText(safeTitle, {
    x: 40,
    y,
    size: 16,
    font: fontBold,
    color: darkColor,
  });

  y -= 14;
  page.drawText(
    `Brand: ${data.brandName}  |  ASIN/SKU: ${data.asin || "N/A"}  |  Platform: ${data.platform.toUpperCase()} (${data.marketplace})  |  Generated: ${new Date().toLocaleDateString()}`,
    {
      x: 40,
      y,
      size: 8,
      font: fontRegular,
      color: mutedColor,
    }
  );

  y -= 12;
  // Divider
  page.drawLine({
    start: { x: 40, y },
    end: { x: 555, y },
    thickness: 1,
    color: borderColor,
  });

  // Section 1: Customer Profile & Core Angle
  y -= 20;
  page.drawRectangle({
    x: 40,
    y: y - 75,
    width: 515,
    height: 85,
    color: cardBg,
    borderColor: borderColor,
    borderWidth: 1,
  });

  page.drawText("1. CORE STRATEGY & TARGET PERSONA", {
    x: 50,
    y: y - 2,
    size: 9,
    font: fontBold,
    color: primaryColor,
  });

  const coreAngle = data.strategy?.core_angle || data.strategy?.creative_direction || "Benefit-led conversion focus";
  const targetCust = data.strategy?.target_customer || data.strategy?.customer_persona || "Value-driven e-commerce shoppers";
  const diffAngle = data.strategy?.differentiation || data.strategy?.primary_benefit || "High durability and premium finish";

  page.drawText(`Core Angle: ${coreAngle.slice(0, 95)}`, {
    x: 50,
    y: y - 18,
    size: 8,
    font: fontBold,
    color: darkColor,
  });

  page.drawText(`Target Persona: ${targetCust.slice(0, 105)}`, {
    x: 50,
    y: y - 32,
    size: 8,
    font: fontRegular,
    color: darkColor,
  });

  page.drawText(`Differentiation: ${diffAngle.slice(0, 105)}`, {
    x: 50,
    y: y - 46,
    size: 8,
    font: fontRegular,
    color: darkColor,
  });

  // Section 2: Objections Handled
  y -= 100;
  page.drawText("2. OBJECTIONS & CONVERSION BARRIERS HANDLED", {
    x: 40,
    y,
    size: 9,
    font: fontBold,
    color: primaryColor,
  });

  y -= 14;
  const objections: string[] = Array.isArray(data.strategy?.objections)
    ? data.strategy.objections
    : [
        "Durability & material authenticity concerns resolved with certified claims",
        "Setup & usability friction overcome via 3-step visual guide in Slot 2",
        "Value vs competitor pricing justified through multi-piece bundle inclusion",
      ];

  objections.slice(0, 3).forEach((obj, idx) => {
    page.drawText(`• ${obj.slice(0, 110)}`, {
      x: 48,
      y,
      size: 8,
      font: fontRegular,
      color: darkColor,
    });
    y -= 12;
  });

  // Section 3: 7-Slot Visual Storyboard Plan
  y -= 10;
  page.drawText("3. 7-SLOT GALLERY STORYBOARD FRAMEWORK", {
    x: 40,
    y,
    size: 9,
    font: fontBold,
    color: primaryColor,
  });

  y -= 16;
  const defaultSlotPlan = [
    { slot: 1, role: "Attention (CTR)", title: "Main Hero on Pure White (85% Fill)" },
    { slot: 2, role: "Interest", title: "Key Benefit Infographic & 3-Step Setup" },
    { slot: 3, role: "Trust", title: "Social Proof, Testimonials & Trust Badges" },
    { slot: 4, role: "Desire", title: "In-Depth Feature Callouts & Materials" },
    { slot: 5, role: "Context", title: "Aspirational Everyday Lifestyle Context" },
    { slot: 6, role: "Comparison", title: "Competitor Matrix (Us vs Conventional)" },
    { slot: 7, role: "Action", title: "Packaging, In-Box Contents & Guarantee" },
  ];

  const slots = (data.strategy?.slots && Array.isArray(data.strategy.slots) && data.strategy.slots.length === 7)
    ? data.strategy.slots.map((s: any, idx: number) => ({
        slot: idx + 1,
        role: s.role || defaultSlotPlan[idx].role,
        title: s.headline || s.concept || defaultSlotPlan[idx].title,
      }))
    : defaultSlotPlan;

  slots.forEach((s: any) => {
    page.drawRectangle({
      x: 40,
      y: y - 18,
      width: 515,
      height: 22,
      color: s.slot % 2 === 0 ? cardBg : rgb(1, 1, 1),
      borderColor: borderColor,
      borderWidth: 0.5,
    });

    page.drawText(`Slot 0${s.slot}`, {
      x: 48,
      y: y - 10,
      size: 8,
      font: fontBold,
      color: primaryColor,
    });

    page.drawText(`[${s.role}]`, {
      x: 95,
      y: y - 10,
      size: 8,
      font: fontBold,
      color: mutedColor,
    });

    page.drawText(s.title.slice(0, 78), {
      x: 165,
      y: y - 10,
      size: 8,
      font: fontRegular,
      color: darkColor,
    });

    y -= 24;
  });

  // Section 4: A+ Content Layout Notes
  y -= 8;
  page.drawText("4. A+ CONTENT MODULAR ARCHITECTURE (5 MODULES)", {
    x: 40,
    y,
    size: 9,
    font: fontBold,
    color: primaryColor,
  });

  y -= 14;
  const aplusNotes = [
    "Module 1: Premium Brand Story Hero Banner (1464x600 px)",
    "Module 2: 3-Feature Split Cards with Supporting Copy (500x500 px each)",
    "Module 3: Full-Bleed Technical Infographic / Spec Callout (970x300 px)",
    "Module 4: Everyday Lifestyle in Action (1464x600 px)",
    "Module 5: Comparison Matrix & Complete Product Guarantee (970x300 px)",
  ];

  aplusNotes.forEach((note) => {
    page.drawText(`• ${note}`, {
      x: 48,
      y,
      size: 7.5,
      font: fontRegular,
      color: darkColor,
    });
    y -= 11;
  });

  // Footer
  page.drawText("Listing Studio • Designed for high-velocity Amazon CRO • Verify sizes in Seller Central before publishing", {
    x: 40,
    y: 25,
    size: 7,
    font: fontRegular,
    color: mutedColor,
  });

  return pdfDoc.save();
}

/**
 * Generate Complete ZIP Bundle for a Listing
 */
export async function generateListingExportZip(listingId: string): Promise<{
  buffer: Buffer;
  filename: string;
  meta: ListingExportBundleMeta;
}> {
  const listing = await getListingById(listingId);
  if (!listing) {
    throw new Error(`Listing ${listingId} not found`);
  }

  const product = listing.productId ? await getProductById(listing.productId) : null;
  const brand = product?.brandId ? await getBrandProfile(product.brandId) : null;
  const rawAssets = await getAssetsByListing(listingId);
  const rawAplusModules = await getAplusModules(listingId);

  const zip = new JSZip();
  const fileItems: ExportFileItem[] = [];

  // Parse Copy
  let copyResult: FullCopyResult | null = null;
  if (listing.copyJson) {
    try {
      copyResult = JSON.parse(listing.copyJson);
    } catch {}
  }
  const currentCopy = copyResult?.current;

  // 1. Generate listing_copy.txt
  const txtCopy = [
    "=================================================================",
    `  AMAZON LISTING COPY EXPORT: ${product?.title || "Listing"}`,
    `  Platform: ${listing.platform.toUpperCase()} | Marketplace: ${listing.marketplace}`,
    `  Generated by Listing Studio: ${new Date().toISOString()}`,
    "=================================================================",
    "",
    "--- FORMAT 1: AMAZON 2026 (75 + 125 CHARS) ---",
    `ITEM NAME (<= 75 chars):`,
    currentCopy?.amazon_2026?.item_name || "",
    "",
    `ITEM HIGHLIGHTS (<= 125 chars):`,
    currentCopy?.amazon_2026?.item_highlights || "",
    "",
    `COMBINED TITLE:`,
    currentCopy ? getDisplayTitle(currentCopy, "amazon_2026") : (product?.title || ""),
    "",
    "",
    "--- FORMAT 2: CLASSIC (<= 200 CHARS) ---",
    `LONG TITLE:`,
    currentCopy?.classic?.long_title || currentCopy?.title || product?.title || "",
    "",
    "",
    "--- 5 KEY BULLET POINTS (<= 250 CHARS EACH) ---",
    ...(currentCopy?.bullets || []).map((b, i) => `${i + 1}. ${b}\n`),
    "",
    "--- PRODUCT DESCRIPTION ---",
    currentCopy?.description || product?.description || "",
    "",
    "",
    "--- BACKEND SEARCH TERMS (STRICT <= 249 BYTES) ---",
    currentCopy?.backend_search_terms || "",
  ].join("\n");

  const copyTxtBuffer = Buffer.from(txtCopy, "utf-8");
  zip.file("listing_copy.txt", copyTxtBuffer);
  fileItems.push({
    name: "listing_copy.txt",
    path: "listing_copy.txt",
    sizeBytes: copyTxtBuffer.length,
    type: "copy",
  });

  // 2. Generate listing_copy.json
  const exportJson = {
    listing_id: listing.id,
    product_title: product?.title,
    brand: brand?.name || "Brand",
    platform: listing.platform || "amazon",
    marketplace: listing.marketplace || "US",
    title_variants: {
      amazon_2026: {
        item_name: currentCopy?.amazon_2026?.item_name || "",
        item_highlights: currentCopy?.amazon_2026?.item_highlights || "",
        combined_title: currentCopy ? getDisplayTitle(currentCopy, "amazon_2026") : "",
      },
      classic_200: {
        long_title: currentCopy?.classic?.long_title || currentCopy?.title || "",
      },
    },
    bullets: currentCopy?.bullets || [],
    description: currentCopy?.description || "",
    backend_search_terms: currentCopy?.backend_search_terms || "",
    keywords_used: currentCopy?.keywords_used || [],
    claims_analysis: copyResult?.claimsAnalysis || null,
    exported_at: new Date().toISOString(),
  };

  const copyJsonBuffer = Buffer.from(JSON.stringify(exportJson, null, 2), "utf-8");
  zip.file("listing_copy.json", copyJsonBuffer);
  fileItems.push({
    name: "listing_copy.json",
    path: "listing_copy.json",
    sizeBytes: copyJsonBuffer.length,
    type: "json",
  });

  // 3. Strategy Summary (PDF & TXT)
  let strategyObj: any = null;
  if (listing.strategyJson) {
    try {
      strategyObj = JSON.parse(listing.strategyJson);
    } catch {}
  }

  const pdfBytes = await generateStrategyPdf({
    productTitle: product?.title || "Amazon Product Listing",
    brandName: brand?.name || "Brand",
    asin: product?.asin || undefined,
    platform: listing.platform || "amazon",
    marketplace: listing.marketplace || "US",
    strategy: strategyObj,
  });

  const pdfBuffer = Buffer.from(pdfBytes);
  zip.file("strategy_summary.pdf", pdfBuffer);
  fileItems.push({
    name: "strategy_summary.pdf",
    path: "strategy_summary.pdf",
    sizeBytes: pdfBuffer.length,
    type: "pdf",
  });

  const strategyTxt = [
    "=================================================================",
    `  STRATEGY SUMMARY: ${product?.title || "Listing"}`,
    `  Brand: ${brand?.name || "Brand"}`,
    "=================================================================",
    "",
    `CORE ANGLE: ${strategyObj?.core_angle || "Benefit-led conversion focus"}`,
    `TARGET PERSONA: ${strategyObj?.target_customer || "High-intent online buyers"}`,
    `DIFFERENTIATION: ${strategyObj?.differentiation || "Premium quality & durability"}`,
    "",
    "OBJECTIONS RESOLVED:",
    ...((strategyObj?.objections || []).map((o: string, idx: number) => `• ${o}`)),
    "",
    "7-SLOT STORYBOARD PLAN:",
    ...((strategyObj?.slots || []).map((s: any, idx: number) => `Slot ${idx + 1} [${s.role || "Gallery"}]: ${s.headline || s.concept || "Feature callout"}`)),
  ].join("\n");

  const strategyTxtBuffer = Buffer.from(strategyTxt, "utf-8");
  zip.file("strategy_summary.txt", strategyTxtBuffer);
  fileItems.push({
    name: "strategy_summary.txt",
    path: "strategy_summary.txt",
    sizeBytes: strategyTxtBuffer.length,
    type: "copy",
  });

  // 4. Numbered Images (images/01_main.png, 02_..., 07_...)
  const imagesFolder = zip.folder("images");
  const slotLabels = [
    "01_main",
    "02_infographic_benefit",
    "03_social_proof",
    "04_feature_callout",
    "05_lifestyle_context",
    "06_comparison_chart",
    "07_packaging_guarantee",
  ];

  for (let slot = 1; slot <= 7; slot++) {
    // Find asset for slot
    const slotAssets = rawAssets.filter((a) => a.slot === slot);
    const selectedAsset = slotAssets.find((a) => a.isSelected) || slotAssets[0];

    const filename = `${slotLabels[slot - 1]}.png`;
    const labelTitle = selectedAsset?.role
      ? `Slot ${slot}: ${selectedAsset.role.toUpperCase()}`
      : `Slot ${slot}: ${slotLabels[slot - 1].replace(/^\d+_/, "").replace(/_/g, " ")}`;

    const imgBuffer = await resolveImageBuffer(
      selectedAsset?.imagePath,
      labelTitle,
      2000,
      2000
    );

    if (imagesFolder) {
      imagesFolder.file(filename, imgBuffer);
      fileItems.push({
        name: filename,
        path: `images/${filename}`,
        sizeBytes: imgBuffer.length,
        type: "image",
      });
    }
  }

  // 5. A+ Content Folder (aplus/module_01.png ... module_05.png, aplus_copy.txt, aplus_copy.json)
  const aplusFolder = zip.folder("aplus");
  const aplusCopyLines: string[] = [
    "=================================================================",
    `  A+ CONTENT COPY EXPORT: ${product?.title || "Listing"}`,
    `  Modules: 5 Standard & Premium Layout Modules`,
    "=================================================================",
    "",
  ];

  const aplusModulesExport: any[] = [];

  for (let pos = 1; pos <= 5; pos++) {
    const mod = rawAplusModules.find((m) => m.position === pos);
    let modCopy: any = null;
    if (mod?.copyJson) {
      try {
        modCopy = JSON.parse(mod.copyJson);
      } catch {}
    }

    let imageAsset = null;
    if (mod?.imageAssetId) {
      imageAsset = await getAssetById(mod.imageAssetId);
    }

    aplusCopyLines.push(`--- MODULE 0${pos} [${mod?.moduleType || "Module"}] ---`);
    aplusCopyLines.push(`HEADLINE: ${modCopy?.headline || "Module Headline"}`);
    aplusCopyLines.push(`BODY: ${modCopy?.body || "Supporting conversion copy"}`);
    if (modCopy?.alt_text) aplusCopyLines.push(`ALT TEXT: ${modCopy.alt_text}`);
    if (modCopy?.image_brief) aplusCopyLines.push(`IMAGE BRIEF: ${modCopy.image_brief}`);
    aplusCopyLines.push("");

    aplusModulesExport.push({
      position: pos,
      moduleType: mod?.moduleType || "standard",
      headline: modCopy?.headline || "",
      body: modCopy?.body || "",
      alt_text: modCopy?.alt_text || "",
      image_brief: modCopy?.image_brief || "",
    });

    const aplusImgFilename = `module_0${pos}.png`;
    const aplusImgBuffer = await resolveImageBuffer(
      imageAsset?.imagePath,
      `A+ Module 0${pos}: ${mod?.moduleType || "Banner"}`,
      1464,
      600
    );

    if (aplusFolder) {
      aplusFolder.file(aplusImgFilename, aplusImgBuffer);
      fileItems.push({
        name: aplusImgFilename,
        path: `aplus/${aplusImgFilename}`,
        sizeBytes: aplusImgBuffer.length,
        type: "image",
      });
    }
  }

  const aplusTxtBuffer = Buffer.from(aplusCopyLines.join("\n"), "utf-8");
  const aplusJsonBuffer = Buffer.from(JSON.stringify(aplusModulesExport, null, 2), "utf-8");

  if (aplusFolder) {
    aplusFolder.file("aplus_copy.txt", aplusTxtBuffer);
    aplusFolder.file("aplus_copy.json", aplusJsonBuffer);
    fileItems.push({
      name: "aplus_copy.txt",
      path: "aplus/aplus_copy.txt",
      sizeBytes: aplusTxtBuffer.length,
      type: "copy",
    });
    fileItems.push({
      name: "aplus_copy.json",
      path: "aplus/aplus_copy.json",
      sizeBytes: aplusJsonBuffer.length,
      type: "json",
    });
  }

  // Generate ZIP
  const zipBuffer = await zip.generateAsync({
    type: "nodebuffer",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });

  const cleanTitle = (product?.asin || product?.title || "amazon_listing")
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 30);
  const zipFilename = `${cleanTitle}_bundle.zip`;

  const meta: ListingExportBundleMeta = {
    listingId,
    asin: product?.asin || undefined,
    title: product?.title || "Listing",
    platform: listing.platform || "amazon",
    marketplace: listing.marketplace || "US",
    imageCount: 7,
    aplusCount: rawAplusModules.length || 5,
    hasCopy: !!listing.copyJson,
    hasStrategy: !!listing.strategyJson,
    files: fileItems,
  };

  return {
    buffer: zipBuffer,
    filename: zipFilename,
    meta,
  };
}
