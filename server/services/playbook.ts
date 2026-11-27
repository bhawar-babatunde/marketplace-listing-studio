import fs from "fs";
import path from "path";
import { z } from "zod";
import { generateJSON, getTextModel, getFallbackTextModel } from "../ai/gemini";
import {
  getListingById,
  getProductById,
  getGrades,
} from "../db/queries";
import { getBrandProfile } from "./brand";

export interface PlaybookHypothesis {
  id: string;
  title: string;
  variable_to_change: string;
  rationale: string;
  metric: "CTR" | "CVR";
  test_platform: "Amazon Manage Your Experiments" | "Shopify A/B";
  keep_criteria: string;
  suggested_duration?: string;
}

export interface PlaybookTemplate {
  id: string;
  title: string;
  category: "ctr" | "cvr" | "creative";
  description: string;
  targetMetric: "CTR" | "CVR";
  hypotheses: PlaybookHypothesis[];
}

export const PLAYBOOK_TEMPLATES: PlaybookTemplate[] = [
  {
    id: "main_image_ctr",
    title: "Main image CTR test",
    category: "ctr",
    targetMetric: "CTR",
    description: "Systematic tests on the Amazon Hero image to maximize click-through rate against search competitors.",
    hypotheses: [
      {
        id: "ctr_1",
        title: "Retail Packaging Inclusion in Hero Shot",
        variable_to_change: "Hero angle showing product beside its premium unboxing retail box vs bare product alone.",
        rationale: "Visual presence of retail packaging conveys brand authority, gifting readiness, and higher perceived value in search grid.",
        metric: "CTR",
        test_platform: "Amazon Manage Your Experiments",
        keep_criteria: "Keep if CTR increases by >= 4.5% with > 90% statistical confidence over 4 weeks.",
        suggested_duration: "4 weeks (minimum 500 search clicks)",
      },
      {
        id: "ctr_2",
        title: "Dynamic 35-Degree Isometric Perspective",
        variable_to_change: "Hero perspective angle changed from flat 2D straight-on to dynamic 35-degree 3D isometric view.",
        rationale: "Shows physical depth, surface texture, and real tactile dimensions, attracting the buyer's eye faster in mobile scroll.",
        metric: "CTR",
        test_platform: "Amazon Manage Your Experiments",
        keep_criteria: "Keep if CTR lift >= 3% with > 85% statistical confidence.",
        suggested_duration: "3-4 weeks",
      },
      {
        id: "ctr_3",
        title: "85% Frame Fill vs Loose Margin",
        variable_to_change: "Zoom crop scale increased to occupy full 85% allowable Amazon frame area vs standard 70% fill.",
        rationale: "Dominates search screen real estate; product appears noticeably larger than adjacent competitor listings.",
        metric: "CTR",
        test_platform: "Amazon Manage Your Experiments",
        keep_criteria: "Keep if CTR improves by >= 3.5% over 4 weeks.",
        suggested_duration: "4 weeks",
      },
      {
        id: "ctr_4",
        title: "Label Contrast & Hero Typography Legibility",
        variable_to_change: "Packaging label orientation rotated precisely toward the lens with enhanced text contrast.",
        rationale: "Allows mobile shoppers to read key claim or volume indicator straight from search thumbnail without zooming.",
        metric: "CTR",
        test_platform: "Amazon Manage Your Experiments",
        keep_criteria: "Keep if search click-through increases by >= 4%.",
        suggested_duration: "4 weeks",
      },
      {
        id: "ctr_5",
        title: "Multi-Piece Bundle Spread vs Single Unit",
        variable_to_change: "Arrangement displaying included accessories/attachments neatly framed alongside hero product.",
        rationale: "Communicates complete turnkey value proposition at first glance, increasing clicks from value-seeking shoppers.",
        metric: "CTR",
        test_platform: "Amazon Manage Your Experiments",
        keep_criteria: "Keep if CTR lift >= 5% with > 95% confidence.",
        suggested_duration: "4 weeks",
      },
    ],
  },
  {
    id: "benefit_order",
    title: "Benefit order test",
    category: "cvr",
    targetMetric: "CVR",
    description: "Reordering bullet points and image gallery cards to immediately overcome top customer friction and boost conversion.",
    hypotheses: [
      {
        id: "bo_1",
        title: "Primary Objection Resolution in Bullet 1",
        variable_to_change: "Swap Bullet 1 to directly address #1 customer doubt/return objection before general feature descriptions.",
        rationale: "Eliminates purchase hesitation above the fold before the customer bounces to another listing.",
        metric: "CVR",
        test_platform: "Amazon Manage Your Experiments",
        keep_criteria: "Keep if unit session percentage (CVR) increases by >= 1.5% absolute lift.",
        suggested_duration: "4 weeks (minimum 250 orders per variation)",
      },
      {
        id: "bo_2",
        title: "Slot 2 Quick-Start Guide vs Spec Sheet",
        variable_to_change: "Slot 2 image changed to a 3-step 'Easy as 1-2-3' visual setup guide instead of technical specs.",
        rationale: "Customers fear complex setup; reassuring ease of use early in the image stack boosts add-to-cart velocity.",
        metric: "CVR",
        test_platform: "Amazon Manage Your Experiments",
        keep_criteria: "Keep if add-to-cart rate increases by >= 6%.",
        suggested_duration: "3-4 weeks",
      },
      {
        id: "bo_3",
        title: "Social Proof & Guarantee Elevation to Slot 3",
        variable_to_change: "Move satisfaction guarantee, certifications, and review stats from slot 6 to slot 3.",
        rationale: "Shoppers who view the first 3 images make their buying decision; early trust cues reduce abandonment.",
        metric: "CVR",
        test_platform: "Amazon Manage Your Experiments",
        keep_criteria: "Keep if CVR lift >= 2% with > 90% confidence.",
        suggested_duration: "4 weeks",
      },
      {
        id: "bo_4",
        title: "CAPITALIZED OUTCOME Syntax in Bullets",
        variable_to_change: "Rewrite all 5 bullet headers to 'EMOTIONAL OUTCOME FIRST: technical mechanism second'.",
        rationale: "Buyers scan bold prefixes on mobile; emotional payoffs trigger faster subconscious buy impulses than specs.",
        metric: "CVR",
        test_platform: "Amazon Manage Your Experiments",
        keep_criteria: "Keep if conversion rate lifts by >= 1.2% over 4 weeks.",
        suggested_duration: "4 weeks",
      },
      {
        id: "bo_5",
        title: "Competitor Comparison Matrix Slot Placement",
        variable_to_change: "Position 'Us vs Them' comparison matrix on slot 4 rather than burying it at slot 7.",
        rationale: "Intercepts active comparison shoppers who are tab-switching between competitors on Amazon.",
        metric: "CVR",
        test_platform: "Amazon Manage Your Experiments",
        keep_criteria: "Keep if CVR increases by >= 2.5% with > 90% statistical confidence.",
        suggested_duration: "4 weeks",
      },
    ],
  },
  {
    id: "lifestyle_vs_infographic",
    title: "Lifestyle vs infographic",
    category: "creative",
    targetMetric: "CVR",
    description: "A/B testing emotional in-context lifestyle photography versus high-information mobile infographic diagrams.",
    hypotheses: [
      {
        id: "lvi_1",
        title: "Slot 2 In-Context Human Lifestyle vs Graphic Callouts",
        variable_to_change: "Slot 2 variant A (warm lifestyle photo with human interaction) vs variant B (studio infographic with pointers).",
        rationale: "Tests whether customer persona needs emotional empathy/aspiration or factual reassurance to convert.",
        metric: "CVR",
        test_platform: "Amazon Manage Your Experiments",
        keep_criteria: "Keep the winning creative if it produces a >= 2.0% CVR delta with > 95% confidence.",
        suggested_duration: "4-6 weeks",
      },
      {
        id: "lvi_2",
        title: "Mobile-First Mega-Text (48pt) vs Minimal Graphic",
        variable_to_change: "Infographic typography scaled up to 48pt mobile-readable font vs subtle 20pt desktop layout.",
        rationale: "Over 78% of Amazon traffic is mobile; unreadable text causes instant swipe-aways.",
        metric: "CVR",
        test_platform: "Amazon Manage Your Experiments",
        keep_criteria: "Keep if mobile CVR lifts by >= 3.0%.",
        suggested_duration: "4 weeks",
      },
      {
        id: "lvi_3",
        title: "Real-Life Problem In-Action vs Exploded Parts Diagram",
        variable_to_change: "Slot 4 showing real messy everyday use scenario resolved vs sterile 3D exploded engineering render.",
        rationale: "Relatable real-world friction resonates more deeply with everyday consumers than engineering schematics.",
        metric: "CVR",
        test_platform: "Amazon Manage Your Experiments",
        keep_criteria: "Keep if overall CVR lifts by >= 1.8%.",
        suggested_duration: "4 weeks",
      },
      {
        id: "lvi_4",
        title: "Demographic Targeting Context (Professional vs Home)",
        variable_to_change: "Lifestyle backdrop set in modern executive workspace vs cozy home environment.",
        rationale: "Identifies which core customer segment represents the highest conversion elasticity.",
        metric: "CVR",
        test_platform: "Amazon Manage Your Experiments",
        keep_criteria: "Keep the variant with higher CVR and lower return rate.",
        suggested_duration: "4 weeks",
      },
      {
        id: "lvi_5",
        title: "UGC-Style Authentic Photo vs Studio CGI Render",
        variable_to_change: "Slot 5 featuring raw authentic unpolished customer perspective photo vs polished 3D CGI graphic.",
        rationale: "Authenticity builds trust and reduces skepticism regarding over-promising rendered visuals.",
        metric: "CVR",
        test_platform: "Amazon Manage Your Experiments",
        keep_criteria: "Keep if CVR is higher by >= 2% over 4 weeks.",
        suggested_duration: "4 weeks",
      },
    ],
  },
];

const HypothesisZodSchema = z.object({
  id: z.string().optional(),
  title: z.string(),
  variable_to_change: z.string(),
  rationale: z.string(),
  metric: z.enum(["CTR", "CVR"]).default("CVR"),
  test_platform: z
    .enum(["Amazon Manage Your Experiments", "Shopify A/B"])
    .default("Amazon Manage Your Experiments"),
  keep_criteria: z.string(),
  suggested_duration: z.string().optional(),
});

const PlaybookResponseSchema = z.object({
  hypotheses: z.array(HypothesisZodSchema),
  executive_summary: z.string().optional(),
});

export async function generatePlaybookHypothesesForListing(listingId: string): Promise<{
  hypotheses: PlaybookHypothesis[];
  executiveSummary: string;
}> {
  const listing = await getListingById(listingId);
  if (!listing) {
    throw new Error(`Listing ${listingId} not found`);
  }

  const product = listing.productId ? await getProductById(listing.productId) : null;
  const brand = product?.brandId ? await getBrandProfile(product.brandId) : null;
  const grades = await getGrades();

  // Parse strategy and copy summaries
  let strategySummary = "No strategy generated yet.";
  if (listing.strategyJson) {
    try {
      const s = JSON.parse(listing.strategyJson);
      strategySummary = `Core Angle: ${s.core_angle || ""}\nTarget Customer: ${s.target_customer || ""}\nKey Objections: ${(s.objections || []).join(", ")}`;
    } catch {}
  }

  let bulletsSummary = "";
  if (listing.copyJson) {
    try {
      const c = JSON.parse(listing.copyJson);
      const cur = c.current || c;
      bulletsSummary = (cur.bullets || []).map((b: string, i: number) => `${i + 1}. ${b}`).join("\n");
    } catch {}
  } else if (product?.bulletsJson) {
    try {
      const bList = JSON.parse(product.bulletsJson);
      bulletsSummary = bList.map((b: string, i: number) => `${i + 1}. ${b}`).join("\n");
    } catch {}
  }

  let graderFindings = "No grader audit recorded.";
  if (grades && grades.length > 0) {
    const latestGrade = grades[0];
    try {
      if (latestGrade.findingsJson) {
        graderFindings = `Grader Audit Findings: ${latestGrade.findingsJson.slice(0, 300)}`;
      }
    } catch {}
  }

  // Load prompt 6.12
  const promptPath = path.join(
    process.cwd(),
    "server",
    "ai",
    "prompts",
    "6.12_playbook_hypotheses.md"
  );
  let promptText = fs.readFileSync(promptPath, "utf-8");
  promptText = promptText
    .replaceAll("{{product_title}}", product?.title || "Product")
    .replaceAll("{{brand_name}}", brand?.name || "Brand")
    .replaceAll("{{category}}", product?.category || "General")
    .replaceAll("{{marketplace}}", listing.marketplace || "US")
    .replaceAll("{{strategy_summary}}", strategySummary)
    .replaceAll("{{bullets_summary}}", bulletsSummary || "Standard feature bullet points.")
    .replaceAll("{{grader_findings}}", graderFindings);

  const model = getTextModel();
  const fallbackModel = getFallbackTextModel();

  const { data } = await generateJSON({
    prompt: promptText,
    schema: PlaybookResponseSchema,
    model,
    fallbackModel,
    timeoutMs: 45000,
  });

  const formattedHypotheses: PlaybookHypothesis[] = (data.hypotheses || []).map((h, idx) => ({
    id: h.id || `hyp_${idx + 1}`,
    title: h.title,
    variable_to_change: h.variable_to_change,
    rationale: h.rationale,
    metric: (h.metric === "CTR" ? "CTR" : "CVR") as "CTR" | "CVR",
    test_platform: (h.test_platform === "Shopify A/B" ? "Shopify A/B" : "Amazon Manage Your Experiments") as any,
    keep_criteria: h.keep_criteria,
    suggested_duration: h.suggested_duration || "4 weeks (minimum 250 orders)",
  }));

  return {
    hypotheses: formattedHypotheses,
    executiveSummary: data.executive_summary || "Conversion optimization hypotheses generated based on listing data.",
  };
}
