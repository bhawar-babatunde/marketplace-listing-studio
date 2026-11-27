import { NextRequest, NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import {
  getListingById,
  getProductById,
  createAsset,
  selectAssetVariant,
  getAssetsBySlot,
} from "@/server/db/queries";
import { runVisionQA, loadProductReferenceImages } from "@/server/services/images";
import { getBrandProfile } from "@/server/services/brand";

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const listing = await getListingById(params.id);
    if (!listing) {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }

    const product = listing.productId ? await getProductById(listing.productId) : null;
    const brandProfile = product?.brandId ? await getBrandProfile(product.brandId) : null;

    const body = await req.json();
    const { slot, imagePath, prompt } = body;

    if (!slot || !imagePath) {
      return NextResponse.json(
        { error: "Slot and imagePath are required" },
        { status: 400 }
      );
    }

    // Read image buffer from disk for Vision QA
    let imgBuffer: Buffer | null = null;
    if (imagePath.startsWith("/uploads/")) {
      const fullDiskPath = path.join(process.cwd(), "data", imagePath);
      if (fs.existsSync(fullDiskPath)) {
        imgBuffer = fs.readFileSync(fullDiskPath);
      }
    }

    if (!imgBuffer) {
      return NextResponse.json(
        { error: "Could not read uploaded image file" },
        { status: 400 }
      );
    }

    const referenceImages = product ? await loadProductReferenceImages(product) : [];

    // Run Vision QA & Sharp Checks on dropped/uploaded image
    const qaResult = await runVisionQA({
      slotNumber: Number(slot),
      imageBuffer: imgBuffer,
      referenceImages,
      platformRules: `${listing.platform.toUpperCase()} product image requirements`,
      claimsWhitelist: brandProfile?.allowed_claims || [],
      textMode: (listing.textMode as any) || "textless_for_overlay",
    });

    const existingSlotAssets = await getAssetsBySlot(params.id, Number(slot));
    const nextVariantIndex = existingSlotAssets.length;

    const asset = await createAsset({
      listingId: params.id,
      slot: Number(slot),
      variantIndex: nextVariantIndex,
      isSelected: true,
      role: Number(slot) === 1 ? "hero" : "benefit",
      source: "manual",
      prompt: prompt || "Manually provided image",
      imagePath,
      qaJson: JSON.stringify(qaResult),
      model: "manual",
      cost: 0,
    });

    if (asset) {
      await selectAssetVariant(params.id, Number(slot), asset.id);
    }

    return NextResponse.json({ success: true, asset, qaResult });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
