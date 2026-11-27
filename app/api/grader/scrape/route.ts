import { NextRequest, NextResponse } from "next/server";
import { getProductProvider } from "@/server/providers/product";
import { getCachedScrape, saveScrapedCache } from "@/server/db/queries";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { identifier, marketplace = "US", forceRescrape = false, maxReviews = 50 } = body;

    if (!identifier || !identifier.trim()) {
      return NextResponse.json(
        { error: "Product ASIN or URL is required" },
        { status: 400 }
      );
    }

    const cleanId = identifier.trim();
    const cleanMp = marketplace.trim().toUpperCase();

    // 1. Check database cache (24 hours default, configurable via SCRAPE_CACHE_HOURS)
    const cacheHours = process.env.SCRAPE_CACHE_HOURS
      ? parseInt(process.env.SCRAPE_CACHE_HOURS, 10)
      : 24;
    const cacheDurationMs = cacheHours * 60 * 60 * 1000;

    if (!forceRescrape) {
      const cached = await getCachedScrape(cleanId, cleanMp);
      if (cached && cached.dataJson) {
        const ageMs = Date.now() - new Date(cached.scrapedAt).getTime();
        if (ageMs < cacheDurationMs) {
          try {
            const parsedData = JSON.parse(cached.dataJson);
            return NextResponse.json({
              success: true,
              fromCache: true,
              lastScraped: cached.scrapedAt,
              data: parsedData,
            });
          } catch (e) {
            console.warn("Failed to parse cached scrape JSON, proceeding to fresh scrape");
          }
        }
      }
    }

    // 2. Perform gentle scrape with random delay using existing scraper provider
    const provider = getProductProvider("scraper");
    const result = await provider.fetch({
      identifier: cleanId,
      marketplace: cleanMp,
      maxReviews,
    });

    if (!result.success || result.blocked) {
      return NextResponse.json({
        success: false,
        blocked: true,
        message: result.message || "Amazon blocked this request. Paste the details manually instead",
        partialData: result.partialData || {
          asin: cleanId.length === 10 ? cleanId.toUpperCase() : undefined,
          marketplace: cleanMp,
        },
        error: result.error,
      });
    }

    // 3. Cache successful results in database with timestamp
    const productData = result.data;
    const now = new Date().toISOString();
    await saveScrapedCache({
      identifier: cleanId,
      asin: productData?.asin || (cleanId.length === 10 ? cleanId.toUpperCase() : undefined),
      marketplace: cleanMp,
      title: productData?.title,
      dataJson: JSON.stringify(productData),
    });

    return NextResponse.json({
      success: true,
      fromCache: false,
      lastScraped: now,
      data: productData,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        blocked: true,
        message: "Amazon blocked this request. Paste the details manually instead",
        error: err.message,
      },
      { status: 200 }
    );
  }
}
