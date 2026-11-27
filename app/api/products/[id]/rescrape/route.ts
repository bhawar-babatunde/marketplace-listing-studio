import { NextRequest, NextResponse } from "next/server";
import { getProductById, updateProduct, insertReviews, getReviews } from "@/server/db/queries";
import { getProductProvider } from "@/server/providers/product";

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const product = await getProductById(params.id);
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const identifier = product.asin || product.title;
    if (!identifier) {
      return NextResponse.json({ error: "Product has no ASIN or identifier to scrape" }, { status: 400 });
    }

    const provider = getProductProvider("scraper");
    const result = await provider.fetch({
      identifier,
      marketplace: product.marketplace || "IN",
    });

    if (!result.success || result.blocked || !result.data) {
      return NextResponse.json(
        {
          success: false,
          blocked: true,
          message:
            result.message ||
            "Amazon blocked this request. Paste the details manually instead",
          error: result.error,
        },
        { status: 200 }
      );
    }

    const scraped = result.data;
    let insertedCount = 0;
    let skippedCount = 0;

    if (scraped.detailedReviews && scraped.detailedReviews.length > 0) {
      const formatted = scraped.detailedReviews.map((r) => ({
        rating: r.rating,
        title: r.title,
        body: r.body,
        reviewDate: r.date,
        verifiedPurchase: r.verifiedPurchase,
        helpfulVotes: r.helpfulVotes,
        country: r.country,
        source: "scraped" as const,
        isCompetitor: false,
      }));

      const ins = await insertReviews(params.id, formatted);
      insertedCount = ins.inserted;
      skippedCount = ins.skipped;
    }

    // Update product rating and summary info
    await updateProduct(params.id, {
      rating: scraped.rating || product.rating,
      reviewCount: scraped.reviewCount || product.reviewCount,
      ratingBreakdownJson: scraped.ratingBreakdown ? JSON.stringify(scraped.ratingBreakdown) : product.ratingBreakdownJson,
      customersSay: scraped.customersSay || product.customersSay,
      qaJson: scraped.qa ? JSON.stringify(scraped.qa) : product.qaJson,
    });

    const all = await getReviews(params.id);

    return NextResponse.json({
      success: true,
      inserted: insertedCount,
      skipped: skippedCount,
      totalReviews: all.length,
      loginWallHit: scraped.loginWallHit,
      loginWallMessage: scraped.loginWallMessage,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
