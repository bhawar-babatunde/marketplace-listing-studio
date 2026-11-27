import { ProductProvider, ProductProviderResponse, ScrapedProductData } from "./types";

export class ManualProductProvider implements ProductProvider {
  name = "manual";

  async fetch(input: { identifier: string; marketplace?: string }): Promise<ProductProviderResponse> {
    // Manual provider receives user-entered information or returns an empty template
    return {
      success: true,
      data: {
        title: "",
        sourceType: "manual",
        marketplace: input.marketplace || "IN",
        bullets: [""],
        description: "",
        category: "",
        price: "",
        localImagePaths: [],
        reviewsText: "",
      },
    };
  }

  formatManualData(data: Partial<ScrapedProductData>): ScrapedProductData {
    return {
      title: data.title || "Untitled Product",
      brand: data.brand,
      category: data.category,
      bullets: data.bullets || [],
      description: data.description,
      price: data.price,
      rating: data.rating,
      reviewCount: data.reviewCount,
      localImagePaths: data.localImagePaths || [],
      imageUrls: data.imageUrls || [],
      reviews: data.reviews || [],
      reviewsText: data.reviewsText,
      asin: data.asin,
      marketplace: data.marketplace || "IN",
      sourceType: "manual",
    };
  }
}
