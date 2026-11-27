import { NextRequest, NextResponse } from "next/server";
import { getProducts, createProduct, insertReviews } from "@/server/db/queries";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const brandId = searchParams.get("brandId") || undefined;
    const search = searchParams.get("search")?.toLowerCase().trim();

    let allProducts = await getProducts(brandId);

    if (search) {
      allProducts = allProducts.filter(
        (p) =>
          p.title.toLowerCase().includes(search) ||
          p.asin?.toLowerCase().includes(search) ||
          p.category?.toLowerCase().includes(search)
      );
    }

    return NextResponse.json(allProducts);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    if (!body.title || !body.title.trim()) {
      return NextResponse.json({ error: "Product title is required" }, { status: 400 });
    }

    const newProduct = await createProduct({
      brandId: body.brandId || null,
      asin: body.asin || null,
      marketplace: body.marketplace || "IN",
      country: body.country || body.marketplace || "IN",
      sourceType: body.sourceType || "manual",
      platformIdsJson: body.platformIdsJson ? JSON.stringify(body.platformIdsJson) : null,
      title: body.title.trim(),
      bulletsJson: Array.isArray(body.bullets) ? JSON.stringify(body.bullets) : body.bulletsJson || null,
      description: body.description || null,
      category: body.category || null,
      attributesJson: body.attributesJson ? JSON.stringify(body.attributesJson) : null,
      price: body.price || null,
      rating: body.rating ? Number(body.rating) : null,
      reviewCount: body.reviewCount ? Number(body.reviewCount) : null,
      ratingBreakdownJson: body.ratingBreakdown ? JSON.stringify(body.ratingBreakdown) : body.ratingBreakdownJson || null,
      customersSay: body.customersSay || null,
      qaJson: body.qa ? JSON.stringify(body.qa) : body.qaJson || null,
      reviewsText: body.reviewsText || null,
      competitorsJson: body.competitorsJson ? JSON.stringify(body.competitorsJson) : null,
      sourceImagesJson: Array.isArray(body.sourceImages)
        ? JSON.stringify(body.sourceImages)
        : body.sourceImagesJson || null,
    });

    if (newProduct) {
      // Auto-insert any scraped or provided reviews
      if (Array.isArray(body.detailedReviews) && body.detailedReviews.length > 0) {
        await insertReviews(
          newProduct.id,
          body.detailedReviews.map((r: any) => ({
            rating: r.rating,
            title: r.title,
            body: r.body,
            reviewDate: r.date || r.reviewDate,
            verifiedPurchase: r.verifiedPurchase,
            helpfulVotes: r.helpfulVotes,
            country: r.country,
            source: r.source || body.sourceType || "scraped",
            isCompetitor: false,
          }))
        );
      } else if (Array.isArray(body.reviews) && body.reviews.length > 0) {
        await insertReviews(
          newProduct.id,
          body.reviews.map((r: any) => ({
            body: typeof r === "string" ? r : r.body || "",
            rating: typeof r === "object" ? r.rating : 5,
            title: typeof r === "object" ? r.title : null,
            source: body.sourceType || "scraped",
            isCompetitor: false,
          }))
        );
      }
    }

    return NextResponse.json(newProduct, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
