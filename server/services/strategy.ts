import fs from "fs";
import path from "path";
import { z } from "zod";
import { generateJSON, generateText, isMockAI, getFallbackTextModel } from "../ai/gemini";
import {
  getProductById,
  getListingById,
  updateListing,
  getReviews,
  getLatestFallbackNotice,
} from "../db/queries";
import { getBrandProfile } from "./brand";

// --- Zod Schemas for Structured Output ---

export const ProductAnalysisSchema = z.object({
  product_type: z.string().default(""),
  category_guess: z.string().default(""),
  colors: z.array(z.string()).default([]),
  materials_visible: z.array(z.string()).default([]),
  shape_and_size_cues: z.string().default(""),
  text_on_packaging: z.array(z.string()).default([]),
  included_items: z.array(z.string()).default([]),
  distinctive_visual_features: z.array(z.string()).default([]),
  must_preserve: z.array(z.string()).default([]),
  unknowns: z.array(z.string()).default([]),
});
export type ProductAnalysis = z.infer<typeof ProductAnalysisSchema>;

export const VoiceOfCustomerSchema = z.object({
  top_desires: z
    .array(
      z.object({
        theme: z.string(),
        evidence_phrases: z.array(z.string()).default([]),
        frequency: z.enum(["high", "med", "low"]).default("high"),
      })
    )
    .default([]),
  top_pains_solved: z.array(z.string()).default([]),
  objections_before_buying: z.array(z.string()).default([]),
  return_or_negative_reasons: z.array(z.string()).default([]),
  who_loves_it: z.string().default(""),
  who_should_NOT_buy: z.string().default(""),
  language_customers_use: z.array(z.string()).default([]),
  claims_customers_make_that_we_can_use: z.array(z.string()).default([]),
  confidence: z.enum(["high", "medium", "low"]).default("high"),
  note: z.string().optional(),
  competitor_gaps: z.array(z.string()).default([]),
});
export type VoiceOfCustomer = z.infer<typeof VoiceOfCustomerSchema>;

export const StrategySlotSchema = z.object({
  slot: z.number(),
  aida: z.string(), // "attention" | "interest" | "desire" | "action"
  goal: z.string(),
  headline: z.string(),
  supporting_points: z.array(z.string()).default([]),
  visual_concept: z.string(),
  composition: z.string().default(""),
  locked: z.boolean().optional().default(false),
});
export type StrategySlot = z.infer<typeof StrategySlotSchema>;

export const CreativeStrategySchema = z.object({
  customer: z.string().default(""),
  pain: z.string().default(""),
  inertia: z.string().default(""),
  differentiators: z
    .array(
      z.object({
        claim: z.string(),
        evidence: z.string().default(""),
        verified: z.boolean().default(true),
      })
    )
    .default([]),
  objections: z
    .array(
      z.object({
        objection: z.string(),
        answered_by_slot: z.number().default(0),
      })
    )
    .default([]),
  not_for: z.string().default(""),
  category_musts: z.array(z.string()).default([]),
  slots: z.array(StrategySlotSchema),
});
export type CreativeStrategy = z.infer<typeof CreativeStrategySchema>;

export interface StrategyDebugInfo {
  prompts: {
    productAnalysis: string;
    voiceOfCustomer: string;
    creativeStrategy: string;
  };
  rawResponses: {
    productAnalysis: any;
    voiceOfCustomer: any;
    creativeStrategy: any;
  };
  inputs: {
    productTitle: string;
    category?: string;
    price?: string;
    bulletsCount: number;
    bullets: string[];
    descriptionLength: number;
    descriptionSnippet: string;
    photoCount: number;
    photoPaths: string[];
    reviewsCount: number;
    competitorReviewsCount: number;
  };
  generatedAt: string;
  isMock: boolean;
}

export interface FullStrategyResult {
  productAnalysis: ProductAnalysis;
  voc: VoiceOfCustomer;
  strategy: CreativeStrategy;
  updatedAt: string;
  isMock?: boolean;
  strategyMismatch?: boolean;
  mismatchReason?: string;
  usedFallback?: boolean;
  modelUsed?: string;
  notice?: string;
  debug?: StrategyDebugInfo;
}

// --- Helper to load and render prompt templates ---
export function loadPrompt(filename: string, variables: Record<string, string>): string {
  const promptPath = path.join(process.cwd(), "server", "ai", "prompts", filename);
  let template = fs.readFileSync(promptPath, "utf-8");

  for (const [key, value] of Object.entries(variables)) {
    template = template.replaceAll(`{{${key}}}`, value || "");
  }

  return template;
}

// --- Product Mismatch Guard (Rule 5) ---
export function checkProductStrategyMatch(
  product: any,
  productAnalysis: ProductAnalysis,
  strategy: CreativeStrategy
): { matches: boolean; reason?: string } {
  const title = (product.title || "").toLowerCase();
  const category = (product.category || "").toLowerCase();
  const productType = (productAnalysis.product_type || "").toLowerCase();
  const categoryGuess = (productAnalysis.category_guess || "").toLowerCase();
  const customer = (strategy.customer || "").toLowerCase();
  const pain = (strategy.pain || "").toLowerCase();
  const slotHeadlines = strategy.slots?.map((s) => s.headline.toLowerCase()).join(" ") || "";

  // 1. Detect bogus fixture keywords that indicate contamination (tea, coffee, etc.)
  const fixtureDomains = [
    {
      name: "tea",
      keywords: ["green tea", "tencha", "tea whisk", "tea powder", "herbal tea"],
    },
    {
      name: "coffee",
      keywords: ["espresso", "coffee beans", "roast blend", "cold brew"],
    },
  ];

  for (const domain of fixtureDomains) {
    const isDomainInProduct = domain.keywords.some(
      (kw) => title.includes(kw) || category.includes(kw)
    );
    if (!isDomainInProduct) {
      const isDomainInStrategy = domain.keywords.some(
        (kw) =>
          productType.includes(kw) ||
          categoryGuess.includes(kw) ||
          customer.includes(kw) ||
          pain.includes(kw) ||
          slotHeadlines.includes(kw)
      );
      if (isDomainInStrategy) {
        return {
          matches: false,
          reason: `Detected unrelated ${domain.name} content in strategy for product "${product.title}"`,
        };
      }
    }
  }

  // 2. Token overlap check between product title and strategy product analysis
  const stopWords = new Set([
    "with",
    "from",
    "that",
    "this",
    "your",
    "pack",
    "size",
    "easy",
    "best",
    "high",
    "plus",
    "pure",
    "brand",
    "item",
    "multi",
    "compact",
    "about",
    "have",
    "more",
    "into",
    "over",
    "premium",
    "authentic",
    "grade",
  ]);

  const extractTokens = (str: string) =>
    str
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !stopWords.has(w));

  const titleTokens = extractTokens(title);
  const categoryTokens = extractTokens(category);
  const productTokens = Array.from(new Set([...titleTokens, ...categoryTokens]));

  const strategyContext = `${productType} ${categoryGuess} ${customer} ${pain} ${slotHeadlines}`;
  const strategyTokens = new Set(extractTokens(strategyContext));

  if (productTokens.length > 0) {
    const matchingTokens = productTokens.filter((token) => strategyTokens.has(token));
    if (matchingTokens.length === 0) {
      return {
        matches: false,
        reason: `Product analysis "${productAnalysis.product_type}" shares 0 relevant keywords with product title "${product.title}"`,
      };
    }
  }

  return { matches: true };
}

// --- Step 1: Product Analysis ---
export async function runProductAnalysis(
  product: any,
  jobId?: string
): Promise<{ data: ProductAnalysis; promptText: string; rawResponse: any }> {
  let bullets: string[] = [];
  try {
    if (product.bulletsJson) bullets = JSON.parse(product.bulletsJson);
  } catch {}

  let photos: string[] = [];
  try {
    if (product.sourceImagesJson) photos = JSON.parse(product.sourceImagesJson);
  } catch {}

  let reviewsCount = 0;
  try {
    const revs = await getReviews(product.id);
    reviewsCount = revs.length;
  } catch {}

  const productFields = JSON.stringify(
    {
      title: product.title,
      brand: product.brand || "",
      category: product.category || "",
      price: product.price || "",
      bullets: bullets,
      description: product.description || "",
      photos_count: photos.length,
      photos_files: photos,
      reviews_recorded: reviewsCount,
    },
    null,
    2
  );

  const prompt = loadPrompt("6.1_product_analysis.md", {
    product_fields: productFields,
  });

  // Rule 3: In live mode, NEVER return fixtures! Only in mock mode generate dynamic mock data
  if (isMockAI()) {
    const mockData: ProductAnalysis = {
      product_type: product.category || product.title.split("|")[0].trim(),
      category_guess: product.category || "General Goods",
      colors: ["Standard"],
      materials_visible: ["Durable materials visible from photos"],
      shape_and_size_cues: `Form factor from ${product.title}`,
      text_on_packaging: [product.title.split("|")[0].trim()],
      included_items: [product.title.split("|")[0].trim()],
      distinctive_visual_features: ["Functional hardware", "Ergonomic design"],
      must_preserve: ["Brand logo", "Form factor and essential controls"],
      unknowns: ["Internal mechanism details not exposed on outer shell"],
    };
    return {
      data: mockData,
      promptText: prompt,
      rawResponse: { mock: true, data: mockData },
    };
  }

  // Live Mode: Pass photos to Gemini Vision + prompt
  const imageInputs = photos.slice(0, 3).map((p) => ({
    path: p,
    mimeType: p.endsWith(".png") ? "image/png" : "image/jpeg",
  }));

  const res = await generateJSON<ProductAnalysis>({
    prompt,
    schema: ProductAnalysisSchema,
    images: imageInputs.length > 0 ? imageInputs : undefined,
    jobId,
  });

  return {
    data: res.data,
    promptText: prompt,
    rawResponse: res.raw,
  };
}

// --- Step 2: Voice of Customer Analysis (Chunked + Flash Model + Competitor Gaps) ---
export async function runVoiceOfCustomer(
  product: any,
  jobId?: string
): Promise<{ data: VoiceOfCustomer; promptText: string; rawResponse: any }> {
  // Load stored reviews from the database
  let dbReviews: any[] = [];
  try {
    if (product?.id) {
      dbReviews = await getReviews(product.id);
    }
  } catch {}

  const productReviews = dbReviews.filter((r) => !r.isCompetitor);
  const competitorReviews = dbReviews.filter((r) => r.isCompetitor);

  const reviewCount = productReviews.length;
  const isLowConfidence = reviewCount < 10;

  // Separate positive and negative reviews
  const positiveReviews = productReviews.filter((r) => !r.rating || r.rating >= 4);
  const negativeReviews = productReviews.filter((r) => r.rating && r.rating < 4);

  // If no DB reviews found, fallback to product.reviewsText
  let rawReviewsText = product.reviewsText?.trim() || "";
  if (productReviews.length === 0 && !rawReviewsText) {
    rawReviewsText = "No customer reviews provided. Base insights on typical buyer psychology in this category.";
  }

  // Rule 3: In live mode, NEVER return fixtures!
  if (isMockAI()) {
    const mockData: VoiceOfCustomer = {
      top_desires: [
        {
          theme: `Reliable performance for ${product.title.split("|")[0].trim()}`,
          evidence_phrases: ["Durable build", "Works as expected out of the box"],
          frequency: "high",
        },
      ],
      top_pains_solved: ["Cheap alternatives that break quickly or leak"],
      objections_before_buying: ["Will it withstand regular usage without clogging?"],
      return_or_negative_reasons: ["Mismatched size or capacity expectation"],
      who_loves_it: "Consumers seeking dependable quality and value.",
      who_should_NOT_buy: "Heavy commercial users needing industrial machinery.",
      language_customers_use: ["Sturdy", "Easy to handle", "Good pressure"],
      claims_customers_make_that_we_can_use: ["Leak-proof when properly tightened"],
      confidence: isLowConfidence ? "low" : "high",
      note: `Mock customer insights based on ${reviewCount} available reviews.`,
      competitor_gaps: ["Competitors suffer from weak plastic parts and seal leakage."],
    };
    return {
      data: mockData,
      promptText: "[Mock VoC - No API Call Made]",
      rawResponse: { mock: true, data: mockData },
    };
  }

  // Model policy: Use fast Gemini Flash model for review grounding
  const flashModel = getFallbackTextModel();

  // Format review groups
  const formatReviewList = (list: any[]) =>
    list
      .map(
        (r, i) =>
          `[Review ${i + 1} | ${r.rating || "?"}/5 Stars | ${
            r.verifiedPurchase ? "Verified" : "Unverified"
          }] ${r.title ? r.title + " - " : ""}${r.body}`
      )
      .join("\n\n");

  let reviewCorpus = "";

  if (productReviews.length > 0) {
    const positiveText = formatReviewList(positiveReviews);
    const negativeText = formatReviewList(negativeReviews);
    const competitorText = formatReviewList(competitorReviews);

    reviewCorpus = [
      `=== POSITIVE REVIEWS (${positiveReviews.length}) ===\n${positiveText || "None recorded"}`,
      `=== CRITICAL & NEGATIVE REVIEWS (${negativeReviews.length}) ===\n${
        negativeText || "None recorded"
      }`,
      competitorReviews.length > 0
        ? `=== COMPETITOR REVIEWS & GAPS (${competitorReviews.length}) ===\n${competitorText}`
        : "",
    ]
      .filter(Boolean)
      .join("\n\n");
  } else {
    reviewCorpus = rawReviewsText;
  }

  // Chunking logic: If there are many reviews (> 15 reviews), summarize in chunks first then merge
  if (productReviews.length > 15) {
    const chunkSize = 12;
    const chunkSummaries: string[] = [];

    for (let i = 0; i < productReviews.length; i += chunkSize) {
      const chunk = productReviews.slice(i, i + chunkSize);
      const chunkText = formatReviewList(chunk);

      const chunkPrompt = `Analyze this batch of customer reviews for "${product.title}". Extract bullet points for:
- Top customer desires & delights
- Complaints, flaws, and negative feedback
- Buying objections mentioned
- Memorable customer verbatim words
Reviews:
${chunkText}`;

      try {
        const chunkRes = await generateText({
          prompt: chunkPrompt,
          model: flashModel,
          jobId,
        });
        chunkSummaries.push(chunkRes.text);
      } catch {
        // If an individual chunk fails, continue
      }
    }

    if (chunkSummaries.length > 0) {
      reviewCorpus = [
        "=== SYNTHESIZED REVIEW BATCHES ===",
        ...chunkSummaries,
        competitorReviews.length > 0
          ? `\n=== COMPETITOR REVIEWS (${competitorReviews.length}) ===\n${formatReviewList(
              competitorReviews
            )}`
          : "",
      ].join("\n\n");
    }
  }

  // Run final Voice of Customer synthesis using Flash model
  const prompt = loadPrompt("6.2_voice_of_customer.md", {
    product_title: product.title,
    reviews_text: reviewCorpus,
  });

  const res = await generateJSON<VoiceOfCustomer>({
    prompt,
    schema: VoiceOfCustomerSchema,
    model: flashModel,
    jobId,
  });

  const result = res.data;

  // Enforce low confidence rule if fewer than 10 reviews
  if (isLowConfidence) {
    result.confidence = "low";
    result.note = `Low confidence (only ${reviewCount} review${
      reviewCount === 1 ? "" : "s"
    } available). Recommended: Upload more customer reviews via CSV or paste manually.`;
  } else if (!result.confidence) {
    result.confidence = reviewCount >= 25 ? "high" : "medium";
  }

  return {
    data: result,
    promptText: prompt,
    rawResponse: res.raw,
  };
}

// --- Step 3: Creative Strategy ---
export async function runCreativeStrategy({
  product,
  listing,
  brandProfile,
  productAnalysis,
  voc,
  lockedSlots = [],
  jobId,
}: {
  product: any;
  listing?: any;
  brandProfile: any;
  productAnalysis: ProductAnalysis;
  voc: VoiceOfCustomer;
  lockedSlots?: StrategySlot[];
  jobId?: string;
}): Promise<{ data: CreativeStrategy; promptText: string; rawResponse: any }> {
  let bullets: string[] = [];
  try {
    if (product.bulletsJson) bullets = JSON.parse(product.bulletsJson);
  } catch {}
  const bulletsFormatted =
    bullets.map((b, i) => `${i + 1}. ${b}`).join("\n") || "None specified";

  let photos: string[] = [];
  try {
    if (product.sourceImagesJson) photos = JSON.parse(product.sourceImagesJson);
  } catch {}

  const prompt = loadPrompt("6.3_creative_strategy.md", {
    platform: listing?.platform || "amazon",
    marketplace: listing?.marketplace || "IN",
    language: listing?.language || "en",
    product_title: product.title,
    product_price: product.price || "Not specified",
    product_bullets: bulletsFormatted,
    product_description: product.description || "None provided",
    photo_count: String(photos.length),
    brand_profile: JSON.stringify(brandProfile || {}),
    product_analysis: JSON.stringify(productAnalysis),
    voc: JSON.stringify(voc),
    competitors: product.competitorsJson || "none",
  });

  // Rule 3: In live mode, NEVER return fixtures!
  if (isMockAI()) {
    const shortTitle = product.title.split("|")[0].trim();
    const defaultSlots: StrategySlot[] = [
      {
        slot: 1,
        aida: "attention",
        goal: "Stop the scroll with pure product clarity",
        headline: shortTitle,
        supporting_points: ["Pure white studio background", "85% frame coverage"],
        visual_concept: `Studio hero shot of ${shortTitle} centered on white background`,
        composition: "Central product hero filling 85% frame, soft contact shadow",
        locked: false,
      },
      {
        slot: 2,
        aida: "interest",
        goal: "Core features & practical benefits",
        headline: "Engineered for Daily Reliability",
        supporting_points: bullets.slice(0, 3),
        visual_concept: "Infographic breakdown highlighting key components",
        composition: "Hero angle with 3 clean callout badges",
        locked: false,
      },
      {
        slot: 3,
        aida: "interest",
        goal: "How it works & technical specs",
        headline: "Precision Engineered Hardware",
        supporting_points: ["Leak-proof construction", "Ergonomic operation"],
        visual_concept: "Close-up cutaway or feature demonstration",
        composition: "Macro view of controls",
        locked: false,
      },
      {
        slot: 4,
        aida: "desire",
        goal: "Real-world application scene",
        headline: "Versatile In Real Use",
        supporting_points: ["Everyday convenience", "Consistent performance"],
        visual_concept: `Lifestyle scene of ${shortTitle} in active use`,
        composition: "Natural lighting in primary environment",
        locked: false,
      },
      {
        slot: 5,
        aida: "desire",
        goal: "Us vs Them comparison",
        headline: "Why Ours Lasts Longer",
        supporting_points: ["Reinforced materials vs cheap plastic", "Leak-free seal"],
        visual_concept: "Split comparison with checkmarks",
        composition: "Clean side-by-side spec grid",
        locked: false,
      },
      {
        slot: 6,
        aida: "desire",
        goal: "Dimensions, specs & capacity",
        headline: "Exact Sizing & Capacity",
        supporting_points: [product.price || "Great Value", "Standard capacity"],
        visual_concept: "Dimension overlay diagram with scale cues",
        composition: "Front profile with clear measurement lines",
        locked: false,
      },
      {
        slot: 7,
        aida: "action",
        goal: "What arrives & confidence guarantee",
        headline: "Complete Package & Guarantee",
        supporting_points: ["Quality checked before dispatch", "Satisfaction guarantee"],
        visual_concept: "Organized unboxing layout showing product and components",
        composition: "Flat-lay arrangement with guarantee badge",
        locked: false,
      },
    ];

    const finalSlots = defaultSlots.map((ds) => {
      const locked = lockedSlots.find((ls) => ls.slot === ds.slot);
      return locked || ds;
    });

    const mockStrategy: CreativeStrategy = {
      customer: `Homeowners and professionals seeking a dependable ${shortTitle}.`,
      pain: "Frustration with flimsy alternatives that leak, crack, or malfunction.",
      inertia: "Tolerating broken or inconvenient equipment.",
      differentiators: [
        {
          claim: "Reinforced construction and dependable seal",
          evidence: "Verified from manufacturer specs",
          verified: true,
        },
      ],
      objections: [
        {
          objection: "Will this withstand regular usage?",
          answered_by_slot: 2,
        },
      ],
      not_for: "Heavy industrial operations requiring specialized commercial equipment.",
      category_musts: ["Clear dimension callouts", "Operating instructions"],
      slots: finalSlots,
    };

    return {
      data: mockStrategy,
      promptText: prompt,
      rawResponse: { mock: true, data: mockStrategy },
    };
  }

  const res = await generateJSON<CreativeStrategy>({
    prompt,
    schema: CreativeStrategySchema,
    jobId,
  });
  const generated = res.data;

  // Preserve locked slots
  if (lockedSlots && lockedSlots.length > 0) {
    generated.slots = generated.slots.map((s: StrategySlot) => {
      const locked = lockedSlots.find((ls) => ls.slot === s.slot);
      return locked || s;
    });
  }

  return {
    data: generated,
    promptText: prompt,
    rawResponse: res.raw,
  };
}

// --- Combined Pipeline for build_strategy Job ---
export async function executeBuildStrategyPipeline({
  listingId,
  productId,
  lockedSlots = [],
  jobId,
  updateProgress,
}: {
  listingId?: string;
  productId?: string;
  lockedSlots?: StrategySlot[];
  jobId?: string;
  updateProgress?: (progress: number) => Promise<any>;
}): Promise<FullStrategyResult> {
  // Resolve listing & product
  let listing = listingId ? await getListingById(listingId) : null;
  const pId = productId || listing?.productId;
  if (!pId) throw new Error("No product ID provided for strategy generation");

  const product = await getProductById(pId);
  if (!product) throw new Error(`Product [${pId}] not found`);

  const brandProfile = product.brandId ? await getBrandProfile(product.brandId) : null;

  if (updateProgress) await updateProgress(10);

  // Step 1: Product Analysis (Multimodal photos + details)
  const paResult = await runProductAnalysis(product, jobId);
  const productAnalysis = paResult.data;
  if (updateProgress) await updateProgress(40);

  // Step 2: Voice of Customer
  const vocResult = await runVoiceOfCustomer(product, jobId);
  const voc = vocResult.data;
  if (updateProgress) await updateProgress(70);

  // Step 3: Creative Strategy
  const stratResult = await runCreativeStrategy({
    product,
    listing,
    brandProfile,
    productAnalysis,
    voc,
    lockedSlots,
    jobId,
  });
  const strategy = stratResult.data;
  if (updateProgress) await updateProgress(90);

  // Step 4: Product-Mismatch Guard (Rule 5)
  const matchCheck = checkProductStrategyMatch(product, productAnalysis, strategy);
  if (!matchCheck.matches) {
    const mismatchMsg = `Strategy did not match this product: ${matchCheck.reason}`;
    console.error(`[StrategyPipeline] GUARD FAILED: ${mismatchMsg}`);

    if (listingId) {
      await updateListing(listingId, {
        strategyJson: JSON.stringify({
          strategyMismatch: true,
          mismatchReason: matchCheck.reason,
          productAnalysis,
          updatedAt: new Date().toISOString(),
        }),
        status: "failed",
      });
    }

    throw new Error(mismatchMsg);
  }

  const fallbackInfo = listingId
    ? await getLatestFallbackNotice(listingId)
    : jobId
    ? await getLatestFallbackNotice(jobId)
    : null;

  // Prepare debug payload (Rule 6 & 7)
  let bullets: string[] = [];
  try {
    if (product.bulletsJson) bullets = JSON.parse(product.bulletsJson);
  } catch {}

  let photos: string[] = [];
  try {
    if (product.sourceImagesJson) photos = JSON.parse(product.sourceImagesJson);
  } catch {}

  let dbReviews: any[] = [];
  try {
    dbReviews = await getReviews(product.id);
  } catch {}

  const debugInfo: StrategyDebugInfo = {
    prompts: {
      productAnalysis: paResult.promptText,
      voiceOfCustomer: vocResult.promptText,
      creativeStrategy: stratResult.promptText,
    },
    rawResponses: {
      productAnalysis: paResult.rawResponse,
      voiceOfCustomer: vocResult.rawResponse,
      creativeStrategy: stratResult.rawResponse,
    },
    inputs: {
      productTitle: product.title,
      category: product.category || undefined,
      price: product.price || undefined,
      bulletsCount: bullets.length,
      bullets: bullets,
      descriptionLength: (product.description || "").length,
      descriptionSnippet: (product.description || "").slice(0, 300),
      photoCount: photos.length,
      photoPaths: photos,
      reviewsCount: dbReviews.filter((r) => !r.isCompetitor).length,
      competitorReviewsCount: dbReviews.filter((r) => r.isCompetitor).length,
    },
    generatedAt: new Date().toISOString(),
    isMock: isMockAI(),
  };

  const fullResult: FullStrategyResult = {
    productAnalysis,
    voc,
    strategy,
    updatedAt: new Date().toISOString(),
    isMock: isMockAI(),
    usedFallback: fallbackInfo?.usedFallback || false,
    modelUsed: fallbackInfo?.modelUsed,
    notice: fallbackInfo?.notice,
    debug: debugInfo,
  };

  // If tied to a listing, save result directly to listings table
  if (listingId) {
    await updateListing(listingId, {
      strategyJson: JSON.stringify(fullResult),
      status: "draft",
    });
  }

  if (updateProgress) await updateProgress(100);

  return fullResult;
}
