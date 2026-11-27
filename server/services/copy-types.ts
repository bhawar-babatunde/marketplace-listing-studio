import { z } from "zod";

// --- Title Formats ---
export const TitleAmazon2026Schema = z.object({
  item_name: z.string().default(""),
  item_highlights: z.string().default(""),
});
export type TitleAmazon2026 = z.infer<typeof TitleAmazon2026Schema>;

export const TitleClassicSchema = z.object({
  long_title: z.string().default(""),
});
export type TitleClassic = z.infer<typeof TitleClassicSchema>;

// --- Zod Schema for Prompt 6.4 with Dual Formats ---
export const ListingCopySchema = z.object({
  format: z.enum(["amazon_2026", "classic_200"]).default("amazon_2026"),
  isMock: z.boolean().optional(),
  amazon_2026: TitleAmazon2026Schema.default({ item_name: "", item_highlights: "" }),
  classic: TitleClassicSchema.default({ long_title: "" }),
  title: z.string().optional(), // For backward compatibility
  bullets: z.array(z.string()).default([]),
  description: z.string().default(""),
  backend_search_terms: z.string().default(""),
  keywords_used: z.array(z.string()).default([]),
  claims_needing_verification: z.array(z.string()).default([]),
});
export type ListingCopy = z.infer<typeof ListingCopySchema>;

export interface CopyVersion {
  id: string;
  timestamp: string;
  field?: string; // "all" | "amazon_2026" | "classic" | "title" | "bullet_1" | etc.
  format?: "amazon_2026" | "classic_200";
  copy: ListingCopy;
  note?: string;
}

export interface ClaimIssue {
  type: "banned_word" | "unverified_superlative" | "unverified_claim";
  text: string;
  field: string;
  message: string;
}

export interface ClaimsCheckResult {
  hasIssues: boolean;
  issues: ClaimIssue[];
  allowedClaimsMatched: string[];
}

export interface FullCopyResult {
  current: ListingCopy;
  versions: CopyVersion[];
  claimsAnalysis: ClaimsCheckResult;
  updatedAt: string;
  isMock?: boolean;
  usedFallback?: boolean;
  modelUsed?: string;
  notice?: string;
}

export interface TitleSettingsConfig {
  defaultTitleFormat: "amazon_2026" | "classic_200";
  classicTitleLimit: number;
  amazon2026ItemNameLimit: number;
  amazon2026HighlightsLimit: number;
  overrides?: Record<string, { classic?: number; itemName?: number; highlights?: number }>;
}

// Default Amazon disallowed phrases / superlatives
export const DISALLOWED_SUPERLATIVES = [
  "#1",
  "number 1",
  "number one",
  "best seller",
  "bestseller",
  "top rated",
  "world's best",
  "miracle",
  "cure",
  "cures",
  "cure-all",
  "100% guaranteed",
  "money back guarantee",
  "fda approved",
  "cheapest",
  "free shipping",
  "discount",
  "hot deal",
];

// --- Helper to resolve combined title ---
export function getDisplayTitle(copy: ListingCopy, format: "amazon_2026" | "classic_200"): string {
  if (format === "amazon_2026") {
    const name = copy.amazon_2026?.item_name || "";
    const highlights = copy.amazon_2026?.item_highlights || "";
    if (name && highlights) return `${name} - ${highlights}`;
    return name || highlights || copy.title || "";
  }
  return copy.classic?.long_title || copy.title || "";
}

// --- Claims Checker (checks both title formats & all fields) ---
export function checkClaimsInCopy(
  copy: ListingCopy,
  allowedClaims: string[] = [],
  bannedWords: string[] = []
): ClaimsCheckResult {
  const issues: ClaimIssue[] = [];
  const allowedClaimsMatched: string[] = [];

  const fieldsToCheck: { name: string; text: string }[] = [
    { name: "Item Name (Amazon 2026)", text: copy.amazon_2026?.item_name || "" },
    { name: "Highlights (Amazon 2026)", text: copy.amazon_2026?.item_highlights || "" },
    { name: "Long Title (Classic)", text: copy.classic?.long_title || copy.title || "" },
    { name: "Bullet 1", text: copy.bullets?.[0] || "" },
    { name: "Bullet 2", text: copy.bullets?.[1] || "" },
    { name: "Bullet 3", text: copy.bullets?.[2] || "" },
    { name: "Bullet 4", text: copy.bullets?.[3] || "" },
    { name: "Bullet 5", text: copy.bullets?.[4] || "" },
    { name: "Description", text: copy.description || "" },
  ];

  const lowerBanned = bannedWords.map((w) => w.toLowerCase().trim()).filter(Boolean);
  const lowerAllowed = allowedClaims.map((w) => w.toLowerCase().trim()).filter(Boolean);

  for (const { name, text } of fieldsToCheck) {
    if (!text) continue;
    const lowerText = text.toLowerCase();

    // Check banned words from Brand Profile
    for (const banned of lowerBanned) {
      if (banned && lowerText.includes(banned)) {
        issues.push({
          type: "banned_word",
          text: banned,
          field: name,
          message: `Contains brand-banned phrase: "${banned}"`,
        });
      }
    }

    // Check generic Amazon disallowed superlatives
    for (const sup of DISALLOWED_SUPERLATIVES) {
      const regex = new RegExp(`\\b${sup.replace("#", "\\#")}\\b`, "i");
      if (regex.test(lowerText) || lowerText.includes(sup)) {
        issues.push({
          type: "unverified_superlative",
          text: sup,
          field: name,
          message: `Contains unsubstantiated superlative or promo phrase: "${sup}"`,
        });
      }
    }

    // Check for matched allowed claims
    for (const allowed of lowerAllowed) {
      if (allowed && lowerText.includes(allowed)) {
        if (!allowedClaimsMatched.includes(allowed)) {
          allowedClaimsMatched.push(allowed);
        }
      }
    }
  }

  // Also flag any claims needing verification reported by AI
  if (copy.claims_needing_verification && copy.claims_needing_verification.length > 0) {
    for (const claim of copy.claims_needing_verification) {
      issues.push({
        type: "unverified_claim",
        text: claim,
        field: "General",
        message: `Claim flagged as needing documentation: "${claim}"`,
      });
    }
  }

  return {
    hasIssues: issues.length > 0,
    issues,
    allowedClaimsMatched,
  };
}

// --- UTF-8 Byte Counter ---
export function countBytes(str: string): number {
  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(str).length;
  }
  return Buffer.byteLength(str, "utf8");
}
