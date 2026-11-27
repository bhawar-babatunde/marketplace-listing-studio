export type ScaleToolType = "variant" | "translate" | "different_product" | "steal_the_look";

export interface ScaleTargetInput {
  targetProductId?: string;
  targetProductTitle?: string;
  targetProductBullets?: string[];
  targetProductDescription?: string;
  targetPhotos?: string[]; // file paths or URLs
  variantDetail?: string; // e.g. "Color: Matte Black, Capacity: 3L"
  language?: string; // e.g. "Spanish"
  marketplace?: string; // e.g. "ES"
  adaptUnits?: boolean;
  referencePhotos?: string[]; // for steal the look
  targetBrandName?: string;
}

export interface ScaleRunPayload {
  tool: ScaleToolType;
  masterListingId: string;
  targets: ScaleTargetInput[];
  extraInstructions?: string;
  costCap?: number;
}

export interface BeforeAfterComparisonItem {
  slot: number;
  beforeHeadline?: string;
  beforeImagePath?: string;
  afterHeadline: string;
  afterImagePath: string;
  adaptationNote: string;
}

export interface RunResultsData {
  tool: ScaleToolType;
  masterListingId: string;
  masterTitle: string;
  createdListingIds: string[];
  totalVariantsCount: number;
  comparisons: Array<{
    targetIndex: number;
    targetLabel: string;
    targetListingId: string;
    beforeTitle: string;
    afterTitle: string;
    beforeBullets: string[];
    afterBullets: string[];
    beforeDescription: string;
    afterDescription: string;
    slots: BeforeAfterComparisonItem[];
  }>;
}
