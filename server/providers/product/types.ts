export interface ScrapedReview {
  title?: string;
  body: string;
  rating?: number;
  date?: string;
  verifiedPurchase?: boolean;
  helpfulVotes?: number;
  country?: string;
}

export interface ScrapedQA {
  question: string;
  answer: string;
}

export interface ScrapedProductData {
  title: string;
  brand?: string;
  category?: string;
  bullets?: string[];
  description?: string;
  price?: string;
  rating?: number;
  reviewCount?: number;
  ratingBreakdown?: Record<string, number>;
  customersSay?: string;
  qa?: ScrapedQA[];
  imageUrls?: string[];
  localImagePaths?: string[];
  reviews?: string[]; // strings for legacy compatibility
  detailedReviews?: ScrapedReview[];
  reviewsText?: string;
  asin?: string;
  marketplace?: string;
  sourceType: "scraper" | "manual" | "asin" | "url";
  loginWallHit?: boolean;
  loginWallMessage?: string;
  imagesMessage?: string;
  uniqueImagesCount?: number;
}

export interface ProductProviderResponse {
  success: boolean;
  data?: ScrapedProductData;
  partialData?: Partial<ScrapedProductData>;
  error?: string;
  blocked?: boolean;
  message?: string;
}

export interface ProductProvider {
  name: string;
  fetch(input: {
    identifier: string;
    marketplace?: string;
    maxReviews?: number;
    scrapeReviewsOnly?: boolean;
  }): Promise<ProductProviderResponse>;
}
