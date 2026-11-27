import { NextRequest, NextResponse } from "next/server";
import { getProductById, updateProduct, insertReviews, deleteAllReviewsForProduct, getReviews } from "@/server/db/queries";
import { getProductProvider } from "@/server/providers/product";

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const product = await getProductById(params.id);
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    let competitors: any[] = [];
    if (product.competitorsJson) {
      try {
        competitors = JSON.parse(product.competitorsJson);
      } catch {}
    }

    const competitorReviews = await getReviews(params.id, { isCompetitor: true });

    return NextResponse.json({
      competitors,
      competitorReviewsCount: competitorReviews.length,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const product = await getProductById(params.id);
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const body = await req.json();
    const competitorAsin = (body.asin || body.identifier || "").trim().toUpperCase();

    if (!competitorAsin) {
      return NextResponse.json({ error: "Competitor ASIN is required" }, { status: 400 });
    }

    let competitors: any[] = [];
    if (product.competitorsJson) {
      try {
        competitors = JSON.parse(product.competitorsJson);
      } catch {}
    }

    // Limit check: up to 3 competitor ASINs
    const exists = competitors.some((c: any) => (typeof c === "string" ? c : c.asin) === competitorAsin);
    if (!exists && competitors.length >= 3) {
      return NextResponse.json(
        { error: "Maximum of 3 competitor ASINs allowed per product" },
        { status: 400 }
      );
    }

    // Scrape competitor ASIN with the same gentle scraper
    const provider = getProductProvider("scraper");
    const result = await provider.fetch({
      identifier: competitorAsin,
      marketplace: product.marketplace || "IN",
    });

    let newCompetitorEntry: any = {
      asin: competitorAsin,
      title: competitorAsin,
      addedAt: new Date().toISOString(),
    };

    let insertedReviewsCount = 0;
    let loginWallMessage: string | undefined;

    if (result.success && result.data) {
      const cData = result.data;
      newCompetitorEntry = {
        asin: cData.asin || competitorAsin,
        title: cData.title || competitorAsin,
        brand: cData.brand,
        rating: cData.rating,
        reviewCount: cData.reviewCount,
        addedAt: new Date().toISOString(),
      };

      if (cData.detailedReviews && cData.detailedReviews.length > 0) {
        const formatted = cData.detailedReviews.map((r) => ({
          rating: r.rating,
          title: r.title ? `[Competitor ${competitorAsin}] ${r.title}` : `[Competitor ${competitorAsin}]`,
          body: r.body,
          reviewDate: r.date,
          verifiedPurchase: r.verifiedPurchase,
          helpfulVotes: r.helpfulVotes,
          country: r.country,
          source: "scraped" as const,
          isCompetitor: true, // Label them is_competitor = true
        }));

        const ins = await insertReviews(params.id, formatted);
        insertedReviewsCount = ins.inserted;
      }

      loginWallMessage = cData.loginWallMessage;
    }

    // Update product competitorsJson
    const updatedCompetitors = exists
      ? competitors.map((c: any) => ((typeof c === "string" ? c : c.asin) === competitorAsin ? newCompetitorEntry : c))
      : [...competitors, newCompetitorEntry];

    await updateProduct(params.id, {
      competitorsJson: JSON.stringify(updatedCompetitors),
    });

    return NextResponse.json({
      success: true,
      competitors: updatedCompetitors,
      insertedReviewsCount,
      loginWallMessage,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const product = await getProductById(params.id);
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const { searchParams } = new URL(req.url);
    const competitorAsin = searchParams.get("asin")?.trim().toUpperCase();

    if (!competitorAsin) {
      return NextResponse.json({ error: "Competitor ASIN required" }, { status: 400 });
    }

    let competitors: any[] = [];
    if (product.competitorsJson) {
      try {
        competitors = JSON.parse(product.competitorsJson);
      } catch {}
    }

    const updatedCompetitors = competitors.filter(
      (c: any) => (typeof c === "string" ? c : c.asin) !== competitorAsin
    );

    await updateProduct(params.id, {
      competitorsJson: JSON.stringify(updatedCompetitors),
    });

    return NextResponse.json({ success: true, competitors: updatedCompetitors });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
