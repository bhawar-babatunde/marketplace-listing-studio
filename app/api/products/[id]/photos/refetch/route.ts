import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import { getProductById, updateProduct } from "@/server/db/queries";
import { getProductProvider } from "@/server/providers/product";
import { isManualPhoto, resolveLocalImagePath } from "@/server/utils/image-dedup";

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const product = await getProductById(params.id);
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const identifier = product.asin || product.title;
    if (!identifier) {
      return NextResponse.json(
        { error: "Product has no ASIN or identifier to scrape" },
        { status: 400 }
      );
    }

    let existingPhotos: string[] = [];
    try {
      if (product.sourceImagesJson) {
        existingPhotos = JSON.parse(product.sourceImagesJson);
      }
    } catch {}

    // Separate manual uploads from scraped photos
    // Rule: Re-fetch photos replaces scraped photos but never deletes ones uploaded by hand
    const manualPhotos = existingPhotos.filter((p) => isManualPhoto(p));
    const oldScrapedPhotos = existingPhotos.filter((p) => !isManualPhoto(p));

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

    const newScrapedPhotos = result.data.localImagePaths || [];

    // Delete old scraped photo files from disk if they are not in the new list
    for (const oldPhoto of oldScrapedPhotos) {
      if (!newScrapedPhotos.includes(oldPhoto)) {
        try {
          const abs = resolveLocalImagePath(oldPhoto);
          if (fs.existsSync(abs)) {
            fs.unlinkSync(abs);
          }
        } catch {}
      }
    }

    // Merge manual photos and new scraped photos (manual photos preserved)
    // Put main scraped photo first if available, followed by manual photos, followed by gallery, capped at 9
    const mergedPhotos: string[] = [];
    if (newScrapedPhotos.length > 0) {
      mergedPhotos.push(newScrapedPhotos[0]);
    }
    for (const m of manualPhotos) {
      if (!mergedPhotos.includes(m)) mergedPhotos.push(m);
    }
    for (const s of newScrapedPhotos.slice(1)) {
      if (!mergedPhotos.includes(s)) mergedPhotos.push(s);
    }

    const finalPhotos = mergedPhotos.slice(0, 9);

    await updateProduct(params.id, {
      sourceImagesJson: JSON.stringify(finalPhotos),
    });

    const msg =
      result.data.imagesMessage ||
      `Re-fetched photos: ${newScrapedPhotos.length} scraped, ${manualPhotos.length} manual preserved.`;

    return NextResponse.json({
      success: true,
      photos: finalPhotos,
      scrapedCount: newScrapedPhotos.length,
      manualPreservedCount: manualPhotos.length,
      message: msg,
    });
  } catch (err: any) {
    console.error("[Refetch API] Error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
