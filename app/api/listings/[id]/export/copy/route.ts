import { NextRequest, NextResponse } from "next/server";
import { getListingById, getProductById } from "@/server/db/queries";
import { FullCopyResult, getDisplayTitle } from "@/server/services/copy-types";

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const listing = await getListingById(params.id);
    if (!listing) {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }

    const product = listing.productId ? await getProductById(listing.productId) : null;

    let copyResult: FullCopyResult | null = null;
    if (listing.copyJson) {
      try {
        copyResult = JSON.parse(listing.copyJson);
      } catch {}
    }

    if (!copyResult || !copyResult.current) {
      return NextResponse.json({ error: "No copy generated for this listing yet" }, { status: 400 });
    }

    const { searchParams } = new URL(req.url);
    const formatType = searchParams.get("format") || "json";
    const current = copyResult.current;

    if (formatType === "txt") {
      const txtContent = [
        "=======================================================",
        `  LISTING COPY EXPORT: ${product?.title || "Listing"}`,
        `  Platform: ${listing.platform.toUpperCase()} | Marketplace: ${listing.marketplace}`,
        `  Generated: ${copyResult.updatedAt || new Date().toISOString()}`,
        "=======================================================",
        "",
        "--- FORMAT 1: AMAZON 2026 (75 + 125) ---",
        `ITEM NAME:`,
        current.amazon_2026?.item_name || "",
        "",
        `ITEM HIGHLIGHTS:`,
        current.amazon_2026?.item_highlights || "",
        "",
        `COMBINED TITLE:`,
        getDisplayTitle(current, "amazon_2026"),
        "",
        "",
        "--- FORMAT 2: CLASSIC (200) ---",
        `LONG TITLE:`,
        current.classic?.long_title || current.title || "",
        "",
        "",
        "--- 5 KEY BULLET POINTS ---",
        ...(current.bullets || []).map((b, i) => `${i + 1}. ${b}\n`),
        "",
        "--- PRODUCT DESCRIPTION ---",
        current.description || "",
        "",
        "",
        "--- BACKEND SEARCH TERMS (249 BYTES) ---",
        current.backend_search_terms || "",
      ].join("\n");

      return new NextResponse(txtContent, {
        headers: {
          "Content-Type": "text/plain; charset=utf-8",
          "Content-Disposition": `attachment; filename="copy_${listing.id}.txt"`,
        },
      });
    }

    // JSON export
    const exportJson = {
      listing_id: listing.id,
      product_title: product?.title,
      platform: listing.platform,
      marketplace: listing.marketplace,
      title_variants: {
        amazon_2026: {
          item_name: current.amazon_2026?.item_name || "",
          item_highlights: current.amazon_2026?.item_highlights || "",
          combined_title: getDisplayTitle(current, "amazon_2026"),
        },
        classic_200: {
          long_title: current.classic?.long_title || current.title || "",
        },
      },
      active_format: current.format || "amazon_2026",
      bullets: current.bullets || [],
      description: current.description || "",
      backend_search_terms: current.backend_search_terms || "",
      keywords_used: current.keywords_used || [],
      claims_needing_verification: current.claims_needing_verification || [],
      claims_analysis: copyResult.claimsAnalysis,
      updated_at: copyResult.updatedAt,
    };

    return new NextResponse(JSON.stringify(exportJson, null, 2), {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="copy_${listing.id}.json"`,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
