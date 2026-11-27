import fs from "fs";
import path from "path";
import { z } from "zod";
import { generateJSON, getTextModel, getFallbackTextModel } from "../ai/gemini";
import { getProductById } from "../db/queries";
import { getBrandProfile } from "./brand";

export interface GraderBreakdownItem {
  area: string;
  score: number;
  max: number;
  why: string;
  top_claim_or_cue?: string;
}

export interface GradedListingResult {
  role: "mine" | "competitor";
  identifier: string; // ASIN or URL
  asin?: string;
  title: string;
  brand?: string;
  price?: string;
  marketplace: string;
  rating?: number;
  reviewCount?: number;
  isLowConfidence: boolean; // Flag if reviewCount < 10
  imageUrls: string[];
  bullets: string[];
  total: number;
  breakdown: GraderBreakdownItem[];
  bottleneck: "CTR" | "CVR" | "trust" | "none";
  top_3_fixes: string[];
  creative_director_note: string;
  extracted_claims: string[];
  lastScraped?: string;
  fromCache?: boolean;
}

export interface WhereYouLoseItem {
  area: string;
  myScore: number;
  competitorScore: number;
  delta: number;
  competitorRole: string;
  competitorTitle: string;
  competitorAsin?: string;
  competitorWhy: string;
  winningClaimOrBullet: string;
}

export interface MissingClaimItem {
  claim: string;
  foundInCompetitor: string;
  competitorAsin?: string;
  isAllowedByBrand: boolean;
  status: "allowed" | "needs_proof";
  label: "Allowed - Add to Listing" | "Needs proof";
  guidance: string;
}

export interface CompareAuditResult {
  mine: GradedListingResult;
  competitors: GradedListingResult[];
  whereYouLose: WhereYouLoseItem[];
  claimsYouDontMake: MissingClaimItem[];
  summary: {
    myTotal: number;
    highestCompetitorTotal: number;
    averageCompetitorTotal: number;
    areasWinning: number;
    areasLosing: number;
    primaryCompetitorBottleneck: string;
  };
}

const BreakdownSchema = z.object({
  area: z.string(),
  score: z.number(),
  max: z.number().default(20),
  why: z.string(),
  top_claim_or_cue: z.string().optional(),
});

const GraderResponseSchema = z.object({
  total: z.number(),
  breakdown: z.array(BreakdownSchema),
  bottleneck: z.enum(["CTR", "CVR", "trust", "none"]).default("CVR"),
  top_3_fixes: z.array(z.string()).default([]),
  creative_director_note: z.string(),
  extracted_claims: z.array(z.string()).default([]),
});

export async function gradeListing(data: {
  role: "mine" | "competitor";
  identifier: string;
  asin?: string;
  title: string;
  brand?: string;
  category?: string;
  price?: string;
  marketplace?: string;
  bullets?: string[];
  description?: string;
  imageUrls?: string[];
  rating?: number;
  reviewCount?: number;
  reviewsSummary?: string;
  lastScraped?: string;
  fromCache?: boolean;
}): Promise<GradedListingResult> {
  const promptPath = path.join(
    process.cwd(),
    "server",
    "ai",
    "prompts",
    "6.9_listing_grader.md"
  );
  let promptText = fs.readFileSync(promptPath, "utf-8");

  const bulletsFormatted = (data.bullets || [])
    .map((b, i) => `${i + 1}. ${b}`)
    .join("\n");

  const imagesSummary = `Total gallery images: ${data.imageUrls?.length || 0}. Sample URLs: ${(data.imageUrls || []).slice(0, 5).join(", ") || "None provided"}`;
  
  const reviewsCount = data.reviewCount ?? 0;
  const isLowConfidence = reviewsCount < 10;
  const reviewsSummary = `Rating: ${data.rating ?? "N/A"}/5. Total reviews count: ${reviewsCount} ${isLowConfidence ? "(WARNING: Under 10 reviews - low confidence sample)" : ""}. ${data.reviewsSummary || ""}`;

  promptText = promptText
    .replaceAll("{{title}}", data.title || "Amazon Product")
    .replaceAll("{{brand}}", data.brand || "Brand")
    .replaceAll("{{category}}", data.category || "General Merchandise")
    .replaceAll("{{price}}", data.price || "N/A")
    .replaceAll("{{marketplace}}", data.marketplace || "US")
    .replaceAll("{{bullets}}", bulletsFormatted || "No bullet points provided.")
    .replaceAll("{{description}}", data.description || "No description provided.")
    .replaceAll("{{images_summary}}", imagesSummary)
    .replaceAll("{{reviews_summary}}", reviewsSummary);

  const model = getTextModel();
  const fallbackModel = getFallbackTextModel();

  const { data: gradeData } = await generateJSON({
    prompt: promptText,
    schema: GraderResponseSchema,
    model,
    fallbackModel,
    timeoutMs: 45000,
  });

  return {
    role: data.role,
    identifier: data.identifier,
    asin: data.asin,
    title: data.title,
    brand: data.brand,
    price: data.price,
    marketplace: data.marketplace || "US",
    rating: data.rating,
    reviewCount: data.reviewCount,
    isLowConfidence,
    imageUrls: data.imageUrls || [],
    bullets: data.bullets || [],
    total: gradeData.total,
    breakdown: gradeData.breakdown,
    bottleneck: gradeData.bottleneck,
    top_3_fixes: gradeData.top_3_fixes,
    creative_director_note: gradeData.creative_director_note,
    extracted_claims: gradeData.extracted_claims,
    lastScraped: data.lastScraped,
    fromCache: data.fromCache,
  };
}

/**
 * Compare "Mine" against up to 3 competitors:
 * Generates "Where you lose" and "Claims you don't make" with strict allowed-claims enforcement.
 */
export function buildCompareAnalysis(
  mine: GradedListingResult,
  competitors: GradedListingResult[],
  brandAllowedClaims: string[] = []
): CompareAuditResult {
  const whereYouLose: WhereYouLoseItem[] = [];

  // 1. Where You Lose
  for (const myArea of mine.breakdown) {
    let worstLoss: WhereYouLoseItem | null = null;

    for (const comp of competitors) {
      const compArea = comp.breakdown.find(
        (b) => b.area.toLowerCase().trim() === myArea.area.toLowerCase().trim()
      );
      if (compArea && compArea.score > myArea.score) {
        const delta = compArea.score - myArea.score;

        // If this is the highest delta for this area so far
        if (!worstLoss || delta > worstLoss.delta) {
          // Find relevant bullet or claim
          const relevantBullet =
            compArea.top_claim_or_cue ||
            comp.bullets.find((b) =>
              b.toLowerCase().includes(myArea.area.toLowerCase().split(" ")[0])
            ) ||
            comp.bullets[0] ||
            "Competitor benefit callout";

          worstLoss = {
            area: myArea.area,
            myScore: myArea.score,
            competitorScore: compArea.score,
            delta,
            competitorRole: `Competitor (${comp.asin || comp.identifier})`,
            competitorTitle: comp.title,
            competitorAsin: comp.asin,
            competitorWhy: compArea.why,
            winningClaimOrBullet: relevantBullet,
          };
        }
      }
    }

    if (worstLoss) {
      whereYouLose.push(worstLoss);
    }
  }

  // Sort where you lose by largest point gap descending
  whereYouLose.sort((a, b) => b.delta - a.delta);

  // 2. Claims You Don't Make
  const myClaimsLower = (mine.extracted_claims || []).map((c) => c.toLowerCase().trim());
  const myFullTextLower = [mine.title, ...(mine.bullets || [])].join(" ").toLowerCase();
  const allowedClaimsNormalized = brandAllowedClaims.map((c) => c.toLowerCase().trim());

  const claimsYouDontMake: MissingClaimItem[] = [];
  const seenClaims = new Set<string>();

  for (const comp of competitors) {
    for (const compClaim of comp.extracted_claims || []) {
      const cleanClaim = compClaim.trim();
      const claimLower = cleanClaim.toLowerCase();

      if (claimLower.length < 5 || seenClaims.has(claimLower)) continue;
      seenClaims.add(claimLower);

      // Check if my listing mentions it
      const alreadyMentioned =
        myClaimsLower.some((mc) => mc.includes(claimLower) || claimLower.includes(mc)) ||
        myFullTextLower.includes(claimLower);

      if (!alreadyMentioned) {
        // Check brand allowed claims
        const isAllowed = allowedClaimsNormalized.some(
          (ac) => ac.includes(claimLower) || claimLower.includes(ac)
        );

        if (isAllowed) {
          claimsYouDontMake.push({
            claim: cleanClaim,
            foundInCompetitor: comp.title,
            competitorAsin: comp.asin,
            isAllowedByBrand: true,
            status: "allowed",
            label: "Allowed - Add to Listing",
            guidance: "Allowed by your brand guidelines. Add this claim to your bullets or A+ content to neutralize competitor advantage.",
          });
        } else {
          // Never suggest a claim that isn't on the allowed-claims list -> label "needs proof"
          claimsYouDontMake.push({
            claim: cleanClaim,
            foundInCompetitor: comp.title,
            competitorAsin: comp.asin,
            isAllowedByBrand: false,
            status: "needs_proof",
            label: "Needs proof",
            guidance: "Competitor leverages this claim. Because this claim is not currently on your Brand Profile allowed-claims list, you must verify and add proof before using it.",
          });
        }
      }
    }
  }

  // Sort: Allowed first, then needs proof
  claimsYouDontMake.sort((a, b) => (a.status === "allowed" ? -1 : 1));

  // 3. Summary stats
  const competitorTotals = competitors.map((c) => c.total);
  const highestCompetitorTotal = competitorTotals.length > 0 ? Math.max(...competitorTotals) : 0;
  const avgCompTotal =
    competitorTotals.length > 0
      ? Math.round(competitorTotals.reduce((a, b) => a + b, 0) / competitorTotals.length)
      : 0;

  return {
    mine,
    competitors,
    whereYouLose,
    claimsYouDontMake,
    summary: {
      myTotal: mine.total,
      highestCompetitorTotal,
      averageCompetitorTotal: avgCompTotal,
      areasWinning: 6 - whereYouLose.length,
      areasLosing: whereYouLose.length,
      primaryCompetitorBottleneck:
        competitors.find((c) => c.total === highestCompetitorTotal)?.bottleneck || "none",
    },
  };
}
