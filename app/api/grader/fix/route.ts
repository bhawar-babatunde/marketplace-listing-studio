import { NextRequest, NextResponse } from "next/server";
import { createProduct, createListing, getBrands } from "@/server/db/queries";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { mine, findings, brandId } = body;

    if (!mine || !mine.title) {
      return NextResponse.json({ error: "Product data is required" }, { status: 400 });
    }

    let targetBrandId = brandId;
    if (!targetBrandId) {
      const allBrands = await getBrands();
      if (allBrands.length > 0) targetBrandId = allBrands[0].id;
    }

    // 1. Create or ensure Product
    const newProduct = await createProduct({
      title: mine.title,
      brandId: targetBrandId || null,
      asin: mine.asin || null,
      marketplace: mine.marketplace || "US",
      category: mine.category || "General",
      price: mine.price || null,
      bulletsJson: JSON.stringify(mine.bullets || []),
      description: mine.description || null,
      sourceImagesJson: JSON.stringify(mine.imageUrls || []),
      rating: mine.rating || null,
      reviewCount: mine.reviewCount || null,
      sourceType: "scraper",
    });

    if (!newProduct) {
      throw new Error("Failed to create product record");
    }

    // 2. Pre-fill strategy with Grader findings
    const initialStrategy = {
      core_angle: `Optimized conversion strategy addressing ${findings?.bottleneck || "CVR"} bottleneck identified in competitive audit.`,
      target_customer: "High-intent Amazon shoppers seeking validated value and performance.",
      differentiation: "Engineered to overcome competitor strengths identified in side-by-side audit.",
      objections: [
        ...(findings?.top_3_fixes || []),
        ...(findings?.whereYouLose || []).map(
          (w: any) => `Counter competitor advantage in ${w.area}: ${w.competitorWhy}`
        ),
      ].slice(0, 5),
      allowed_claims_to_add: (findings?.claimsYouDontMake || [])
        .filter((c: any) => c.status === "allowed")
        .map((c: any) => c.claim),
      unverified_claims_needing_proof: (findings?.claimsYouDontMake || [])
        .filter((c: any) => c.status === "needs_proof")
        .map((c: any) => c.claim),
      source: "grader_audit",
    };

    // 3. Create Draft Listing
    const newListing = await createListing({
      productId: newProduct.id,
      platform: "amazon",
      marketplace: mine.marketplace || "US",
      language: "en",
      status: "draft",
      strategyJson: JSON.stringify(initialStrategy),
      copyJson: null,
    });

    return NextResponse.json({
      success: true,
      listingId: newListing?.id,
      productId: newProduct.id,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to create draft listing from audit" },
      { status: 500 }
    );
  }
}
