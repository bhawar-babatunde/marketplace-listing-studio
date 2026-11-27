import { NextRequest, NextResponse } from "next/server";
import { getProductById, updateProduct } from "@/server/db/queries";
import { deduplicateStoredPhotos } from "@/server/utils/image-dedup";

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const product = await getProductById(params.id);
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    let photos: string[] = [];
    try {
      if (product.sourceImagesJson) {
        photos = JSON.parse(product.sourceImagesJson);
      }
    } catch {}

    if (photos.length === 0) {
      return NextResponse.json({
        success: true,
        photos: [],
        removedCount: 0,
        message: "No photos to deduplicate.",
      });
    }

    const result = await deduplicateStoredPhotos(photos, {
      deleteFromDisk: true,
      minDimension: 500,
    });

    await updateProduct(params.id, {
      sourceImagesJson: JSON.stringify(result.keptPhotos),
    });

    return NextResponse.json({
      success: true,
      photos: result.keptPhotos,
      removedCount: result.removedCount,
      removedPhotos: result.removedPhotos,
      message: `Removed ${result.removedCount} duplicate${result.removedCount === 1 ? "" : "s"}. ${result.message}`,
    });
  } catch (err: any) {
    console.error("[Dedup API] Error:", err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
