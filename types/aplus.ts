export type AplusLayoutType = "premium_desktop" | "premium_mobile" | "basic";

export interface AplusModuleSizeConfig {
  width: number;
  height: number;
  aspectRatio: "16:9" | "1:1" | "4:3" | "3:4" | "custom";
  description: string;
}

export const DEFAULT_APLUS_SIZES: Record<AplusLayoutType, Record<number, AplusModuleSizeConfig>> = {
  premium_desktop: {
    1: { width: 1464, height: 600, aspectRatio: "custom", description: "Premium Full-Width Hero Banner" },
    2: { width: 1464, height: 600, aspectRatio: "custom", description: "Premium 4-Card Feature Row" },
    3: { width: 1464, height: 600, aspectRatio: "custom", description: "Premium Comparison Table Banner" },
    4: { width: 1464, height: 600, aspectRatio: "custom", description: "Premium Full-Width Lifestyle Story" },
    5: { width: 1464, height: 600, aspectRatio: "custom", description: "Premium Technical Specs & Guarantee Banner" },
  },
  premium_mobile: {
    1: { width: 600, height: 450, aspectRatio: "4:3", description: "Premium Mobile Header Banner" },
    2: { width: 600, height: 450, aspectRatio: "4:3", description: "Premium Mobile Benefits Card" },
    3: { width: 600, height: 450, aspectRatio: "4:3", description: "Premium Mobile Comparison Card" },
    4: { width: 600, height: 450, aspectRatio: "4:3", description: "Premium Mobile Lifestyle Story" },
    5: { width: 600, height: 450, aspectRatio: "4:3", description: "Premium Mobile Specs & Q&A Card" },
  },
  basic: {
    1: { width: 970, height: 600, aspectRatio: "custom", description: "Standard Full-Width Hero (970x600)" },
    2: { width: 970, height: 300, aspectRatio: "custom", description: "Standard 4-Image Benefit Row (970x300)" },
    3: { width: 970, height: 600, aspectRatio: "custom", description: "Standard Comparison Table (970x600)" },
    4: { width: 970, height: 600, aspectRatio: "custom", description: "Standard Single Image & Sidebar (970x600)" },
    5: { width: 970, height: 300, aspectRatio: "custom", description: "Standard Specs / Highlights Banner (970x300)" },
  },
};

export interface AplusKeyBenefitItem {
  title: string;
  description: string;
}

export interface AplusComparisonRow {
  feature: string;
  us: string | boolean;
  generic: string | boolean;
}

export interface AplusFaqSpecItem {
  question_or_spec: string;
  answer_or_value: string;
}

export interface AplusModuleData {
  position: number;
  module_type: "brand_hero" | "key_benefits" | "comparison_chart" | "lifestyle_story" | "faq_specs";
  title: string;
  headline: string;
  body: string;
  image_brief: string;
  alt_text: string;
  benefits_list?: AplusKeyBenefitItem[];
  comparison_data?: {
    our_name: string;
    rows: AplusComparisonRow[];
  };
  faq_specs_list?: AplusFaqSpecItem[];
}

export function countWords(str?: string): number {
  if (!str) return 0;
  return str.trim().split(/\s+/).filter(Boolean).length;
}
