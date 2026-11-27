import fs from "fs";
import path from "path";
import crypto from "crypto";
import { generateJSON, isMockAI } from "../ai/gemini";
import { getProductById, getListingById, updateListing, getBrandById } from "../db/queries";
import { getBrandProfile } from "./brand";
import { loadPrompt } from "./strategy";
import {
  ListingCopySchema,
  type ListingCopy,
  type CopyVersion,
  type ClaimIssue,
  type ClaimsCheckResult,
  type FullCopyResult,
  checkClaimsInCopy,
  countBytes,
  getDisplayTitle,
} from "./copy-types";

export * from "./copy-types";

// --- Resolve Title Limits with Overrides ---
export function getTitleLimits(marketplace: string = "IN", category?: string) {
  const classicLimit = parseInt(process.env.CLASSIC_TITLE_LIMIT || "200", 10);
  const nameLimit = parseInt(process.env.AMAZON_2026_ITEM_NAME_LIMIT || "75", 10);
  const highlightsLimit = parseInt(process.env.AMAZON_2026_HIGHLIGHTS_LIMIT || "125", 10);

  let overrides: any = {};
  try {
    if (process.env.TITLE_LIMIT_OVERRIDES_JSON) {
      overrides = JSON.parse(process.env.TITLE_LIMIT_OVERRIDES_JSON);
    }
  } catch {}

  const mpUpper = marketplace.toUpperCase();
  const override = overrides[mpUpper] || (category ? overrides[category] : undefined) || {};

  return {
    classicTitleLimit: override.classic || classicLimit,
    amazon2026NameLimit: override.itemName || nameLimit,
    amazon2026HighlightsLimit: override.highlights || highlightsLimit,
  };
}

// --- Generate / Regenerate Copy ---
export async function generateListingCopy({
  listingId,
  productId,
  fieldToRegenerate = "all",
  currentCopy,
  existingVersions = [],
  jobId,
}: {
  listingId?: string;
  productId?: string;
  fieldToRegenerate?:
    | "all"
    | "amazon_2026"
    | "classic_200"
    | "title"
    | "bullet_1"
    | "bullet_2"
    | "bullet_3"
    | "bullet_4"
    | "bullet_5"
    | "description"
    | "backend_search_terms";
  currentCopy?: ListingCopy | null;
  existingVersions?: CopyVersion[];
  jobId?: string;
}): Promise<FullCopyResult> {
  let listing = listingId ? await getListingById(listingId) : null;
  const pId = productId || listing?.productId;
  if (!pId) throw new Error("Product ID is required for copy generation");

  const product = await getProductById(pId);
  if (!product) throw new Error(`Product [${pId}] not found`);

  const brand = product.brandId ? await getBrandById(product.brandId) : null;
  const marketplace = listing?.marketplace || product.marketplace || "IN";
  const category = product.category || undefined;
  const platform = listing?.platform || "amazon";

  const limits = getTitleLimits(marketplace, category);

  let bannedWords: string[] = [];
  try {
    if (brand?.doNotSayJson) bannedWords = JSON.parse(brand.doNotSayJson);
  } catch {}

  let allowedClaims: string[] = [];
  try {
    if (brand?.certificationsJson) allowedClaims = JSON.parse(brand.certificationsJson);
  } catch {}

  let generatedCopy: ListingCopy;
  let usedFallback = false;
  let modelUsed = "";
  let notice: string | undefined;

  // Determine initial default format
  const isNonAmazon = platform === "shopify" || platform === "tiktok_shop" || platform === "walmart";
  const defaultFormat = isNonAmazon
    ? "classic_200"
    : (process.env.DEFAULT_TITLE_FORMAT as "amazon_2026" | "classic_200") || "amazon_2026";

  if (isMockAI()) {
    const brandPrefix = brand?.name ? `${brand.name} ` : "";
    const cleanTitle = (product.title || "Premium Product").split("|")[0].trim();
    generatedCopy = {
      format: defaultFormat,
      isMock: true,
      amazon_2026: {
        item_name: `${brandPrefix}${cleanTitle}`.slice(0, limits.amazon2026NameLimit),
        item_highlights: "Durable Construction, Easy Operation, High Efficiency, Multi-Purpose Use".slice(
          0,
          limits.amazon2026HighlightsLimit
        ),
      },
      classic: {
        long_title: `${brandPrefix}${product.title || cleanTitle}`.slice(
          0,
          limits.classicTitleLimit
        ),
      },
      title: `${brandPrefix}${product.title || cleanTitle}`,
      bullets: [
        "HIGH PERFORMANCE: Engineered with heavy-duty components for long-lasting reliability and daily use.",
        "ERGONOMIC DESIGN: Comfortable grip and effortless operation minimizes user fatigue.",
        "PRECISION CONTROL: Fully adjustable mechanism delivers consistent results across all applications.",
        "LEAK-PROOF INTEGRITY: Reinforced sealing keeps contents secure without mess, drips, or pressure loss.",
        "MULTI-PURPOSE VERSATILITY: Ideal for home, garden, automotive detailing, and commercial maintenance.",
      ],
      description:
        `Built for everyday reliability, the ${product.title} provides consistent performance and durable craftsmanship. Designed with high-grade components to resist wear and tear, it offers intuitive operation for both routine tasks and demanding jobs.`,
      backend_search_terms:
        "premium durable hardware multi purpose ergonomic heavy duty reliable portable",
      keywords_used: [
        cleanTitle.toLowerCase().slice(0, 30),
        "durable",
        "ergonomic",
        "reliable",
      ],
      claims_needing_verification: [],
    };
  } else {
    let strategyJson = "none";
    if (listing?.strategyJson) {
      strategyJson = listing.strategyJson;
    }

    const prompt = loadPrompt("6.4_listing_copy.md", {
      marketplace,
      language: listing?.language || "en",
      strategy_json: strategyJson,
      voice_notes: brand?.voiceNotes || "Modern, informative, benefits-first, premium tone.",
      claims_whitelist: JSON.stringify(allowedClaims),
      do_not_say: JSON.stringify(bannedWords),
      classic_title_limit: String(limits.classicTitleLimit),
      amazon_2026_name_limit: String(limits.amazon2026NameLimit),
      amazon_2026_highlights_limit: String(limits.amazon2026HighlightsLimit),
    });

    const res = await generateJSON<ListingCopy>({
      prompt,
      schema: ListingCopySchema,
      jobId,
    });
    usedFallback = res.usedFallback;
    modelUsed = res.modelUsed;
    notice = res.notice;
    generatedCopy = {
      ...res.data,
      format: defaultFormat,
    };
  }

  // Handle selective field / variant regeneration
  let finalCopy: ListingCopy = { ...generatedCopy };

  if (currentCopy) {
    finalCopy = {
      ...currentCopy,
      format: currentCopy.format || defaultFormat,
      amazon_2026: currentCopy.amazon_2026 || generatedCopy.amazon_2026,
      classic: currentCopy.classic || generatedCopy.classic,
    };

    if (fieldToRegenerate === "all") {
      finalCopy = {
        ...generatedCopy,
        format: currentCopy.format || defaultFormat,
      };
    } else if (fieldToRegenerate === "amazon_2026") {
      finalCopy.amazon_2026 = generatedCopy.amazon_2026;
      finalCopy.format = "amazon_2026";
    } else if (fieldToRegenerate === "classic_200" || fieldToRegenerate === "title") {
      finalCopy.classic = generatedCopy.classic;
      finalCopy.format = "classic_200";
    } else if (fieldToRegenerate === "description") {
      finalCopy.description = generatedCopy.description;
    } else if (fieldToRegenerate === "backend_search_terms") {
      finalCopy.backend_search_terms = generatedCopy.backend_search_terms;
    } else if (fieldToRegenerate.startsWith("bullet_")) {
      const bulletIndex = parseInt(fieldToRegenerate.replace("bullet_", ""), 10) - 1;
      if (bulletIndex >= 0 && bulletIndex < 5 && generatedCopy.bullets[bulletIndex]) {
        const newBullets = [...(finalCopy.bullets || [])];
        newBullets[bulletIndex] = generatedCopy.bullets[bulletIndex];
        finalCopy.bullets = newBullets;
      }
    }
  }

  // Keep display title synced
  finalCopy.title = getDisplayTitle(finalCopy, finalCopy.format);

  // Check claims compliance
  const claimsAnalysis = checkClaimsInCopy(finalCopy, allowedClaims, bannedWords);

  // Append version history
  const newVersion: CopyVersion = {
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    field: fieldToRegenerate,
    format: finalCopy.format,
    copy: JSON.parse(JSON.stringify(finalCopy)),
    note:
      fieldToRegenerate === "all"
        ? "Full copy generation (both formats)"
        : fieldToRegenerate === "amazon_2026"
        ? "Generated Amazon 2026 format"
        : fieldToRegenerate === "classic_200"
        ? "Generated Classic 200 format"
        : `Regenerated ${fieldToRegenerate.replace("_", " ")}`,
  };

  const updatedVersions = [newVersion, ...(existingVersions || [])].slice(0, 15);

  const fullResult: FullCopyResult = {
    current: finalCopy,
    versions: updatedVersions,
    claimsAnalysis,
    updatedAt: new Date().toISOString(),
    usedFallback,
    modelUsed,
    notice,
  };

  // If tied to a listing, save directly to SQLite
  if (listingId) {
    await updateListing(listingId, {
      copyJson: JSON.stringify(fullResult),
    });
  }

  return fullResult;
}
