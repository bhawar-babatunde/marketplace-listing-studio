import { NextRequest, NextResponse } from "next/server";
import { getProductById, getReviews, insertReviews, deleteAllReviewsForProduct } from "@/server/db/queries";

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const product = await getProductById(params.id);
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const { searchParams } = new URL(req.url);
    const search = searchParams.get("search") || undefined;
    const isCompetitorParam = searchParams.get("isCompetitor");
    const isCompetitor = isCompetitorParam !== null ? isCompetitorParam === "true" : undefined;

    const allReviews = await getReviews(params.id, { isCompetitor, search });

    // Calculate live breakdown from reviews table
    const productOnlyReviews = allReviews.filter((r) => !r.isCompetitor);
    let totalRatings = 0;
    let starSum = 0;
    const starCounts: Record<string, number> = { "5": 0, "4": 0, "3": 0, "2": 0, "1": 0 };

    for (const r of productOnlyReviews) {
      if (r.rating) {
        const rounded = String(Math.min(5, Math.max(1, Math.round(r.rating))));
        starCounts[rounded] = (starCounts[rounded] || 0) + 1;
        starSum += r.rating;
        totalRatings++;
      }
    }

    const avgRating = totalRatings > 0 ? parseFloat((starSum / totalRatings).toFixed(1)) : product.rating || null;
    const breakdownPercent: Record<string, number> = {};
    for (const star of ["5", "4", "3", "2", "1"]) {
      breakdownPercent[star] = totalRatings > 0 ? Math.round((starCounts[star] / totalRatings) * 100) : 0;
    }

    // Parse stored rating breakdown on product if table is small
    let finalBreakdown = breakdownPercent;
    if (totalRatings < 5 && product.ratingBreakdownJson) {
      try {
        finalBreakdown = JSON.parse(product.ratingBreakdownJson);
      } catch {}
    }

    let qaList: any[] = [];
    if (product.qaJson) {
      try {
        qaList = JSON.parse(product.qaJson);
      } catch {}
    }

    return NextResponse.json({
      reviews: allReviews,
      stats: {
        total: allReviews.length,
        productReviewsCount: productOnlyReviews.length,
        competitorReviewsCount: allReviews.filter((r) => r.isCompetitor).length,
        averageRating: avgRating,
        ratingBreakdown: finalBreakdown,
        customersSay: product.customersSay || null,
        qa: qaList,
      },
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
    const source = body.source || "manual";
    const isCompetitor = Boolean(body.isCompetitor);

    let reviewsToInsert: Array<{
      rating?: number | null;
      title?: string | null;
      body: string;
      reviewDate?: string | null;
      verifiedPurchase?: boolean;
      helpfulVotes?: number;
      country?: string | null;
      source?: "scraped" | "manual" | "csv";
      isCompetitor?: boolean;
    }> = [];

    // Case 1: Structured array of reviews
    if (Array.isArray(body.reviews)) {
      reviewsToInsert = body.reviews.map((r: any) => ({
        rating: r.rating !== undefined ? Number(r.rating) : 5,
        title: r.title ? String(r.title).trim() : null,
        body: String(r.body || r.text || "").trim(),
        reviewDate: r.reviewDate || r.date || null,
        verifiedPurchase: Boolean(r.verifiedPurchase),
        helpfulVotes: Number(r.helpfulVotes) || 0,
        country: r.country || null,
        source: r.source || source,
        isCompetitor: r.isCompetitor !== undefined ? Boolean(r.isCompetitor) : isCompetitor,
      }));
    }
    // Case 2: Raw CSV text
    else if (body.csvText) {
      reviewsToInsert = parseCsvReviews(body.csvText, source, isCompetitor);
    }
    // Case 3: Raw pasted manual text
    else if (body.manualText) {
      reviewsToInsert = parseManualPastedReviews(body.manualText, isCompetitor);
    }

    if (reviewsToInsert.length === 0) {
      return NextResponse.json({ error: "No valid reviews found to insert" }, { status: 400 });
    }

    const result = await insertReviews(params.id, reviewsToInsert);

    const all = await getReviews(params.id);

    return NextResponse.json({
      success: true,
      inserted: result.inserted,
      skipped: result.skipped,
      totalCount: all.length,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { searchParams } = new URL(req.url);
    const isCompetitorParam = searchParams.get("isCompetitor");
    const isCompetitor = isCompetitorParam !== null ? isCompetitorParam === "true" : undefined;

    await deleteAllReviewsForProduct(params.id, isCompetitor);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// Helper: Parse CSV reviews
function parseCsvReviews(csvText: string, source: "scraped" | "manual" | "csv", isCompetitor: boolean) {
  const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];

  // Parse header
  const header = lines[0].split(",").map((h) => h.trim().toLowerCase().replace(/^["']|["']$/g, ""));
  const ratingCol = header.findIndex((h) => h.includes("rating") || h.includes("star") || h.includes("score"));
  const titleCol = header.findIndex((h) => h.includes("title") || h.includes("headline") || h.includes("subject"));
  const bodyCol = header.findIndex((h) => h.includes("body") || h.includes("content") || h.includes("review") || h.includes("text"));
  const dateCol = header.findIndex((h) => h.includes("date") || h.includes("time"));
  const verifiedCol = header.findIndex((h) => h.includes("verified"));

  const list: any[] = [];
  const startIdx = bodyCol !== -1 || ratingCol !== -1 ? 1 : 0;

  for (let i = startIdx; i < lines.length; i++) {
    const rawLine = lines[i];
    // Simple CSV row parser handling quotes
    const cells: string[] = [];
    let insideQuotes = false;
    let currentCell = "";
    for (let c = 0; c < rawLine.length; c++) {
      const char = rawLine[c];
      if (char === '"' || char === "'") {
        insideQuotes = !insideQuotes;
      } else if (char === "," && !insideQuotes) {
        cells.push(currentCell.trim().replace(/^["']|["']$/g, ""));
        currentCell = "";
      } else {
        currentCell += char;
      }
    }
    cells.push(currentCell.trim().replace(/^["']|["']$/g, ""));

    const body = bodyCol !== -1 && cells[bodyCol] ? cells[bodyCol] : cells[cells.length - 1];
    if (!body || body.trim().length < 3) continue;

    const ratingVal = ratingCol !== -1 && cells[ratingCol] ? parseFloat(cells[ratingCol]) : 5;
    const titleVal = titleCol !== -1 && cells[titleCol] ? cells[titleCol] : undefined;
    const dateVal = dateCol !== -1 && cells[dateCol] ? cells[dateCol] : undefined;
    const verifiedVal = verifiedCol !== -1 && cells[verifiedCol] ? /true|yes|1/i.test(cells[verifiedCol]) : false;

    list.push({
      rating: isNaN(ratingVal) ? 5 : ratingVal,
      title: titleVal,
      body: body.trim(),
      reviewDate: dateVal,
      verifiedPurchase: verifiedVal,
      source: "csv",
      isCompetitor,
    });
  }

  return list;
}

// Helper: Parse pasted text
function parseManualPastedReviews(text: string, isCompetitor: boolean) {
  // Split on --- separator or double newlines
  const rawItems = text.includes("---")
    ? text.split("---")
    : text.split(/\n\s*\n/);

  const list: any[] = [];

  for (const item of rawItems) {
    const trimmed = item.trim();
    if (!trimmed || trimmed.length < 5) continue;

    // Check if format has [Rating: X/5] Title: Body
    let rating = 5;
    let title: string | undefined;
    let body = trimmed;

    const ratingMatch = trimmed.match(/^\[(?:Rating:\s*)?([1-5])(?:\/5|\s*stars?)?\]/i);
    if (ratingMatch) {
      rating = parseInt(ratingMatch[1], 10);
      body = trimmed.replace(ratingMatch[0], "").trim();
    }

    const colonIdx = body.indexOf(":");
    if (colonIdx > 0 && colonIdx < 60 && !body.slice(0, colonIdx).includes("\n")) {
      title = body.slice(0, colonIdx).trim();
      body = body.slice(colonIdx + 1).trim();
    }

    list.push({
      rating,
      title,
      body,
      source: "manual",
      isCompetitor,
    });
  }

  return list;
}
