import { NextRequest, NextResponse } from "next/server";
import {
  getAssetById,
  updateAsset,
  getListingById,
  getProductById,
  getAssetsBySlot,
} from "@/server/db/queries";
import { getBrandProfile } from "@/server/services/brand";

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const asset = await getAssetById(params.id);
    if (!asset) {
      return NextResponse.json({ error: "Asset not found" }, { status: 404 });
    }

    const listing = asset.listingId ? await getListingById(asset.listingId) : null;
    const product = listing?.productId ? await getProductById(listing.productId) : null;
    const brandProfile = product?.brandId ? await getBrandProfile(product.brandId) : null;

    // Get all versions/variants for this slot to allow version switching
    let versions: any[] = [];
    if (asset.listingId && asset.slot) {
      versions = await getAssetsBySlot(asset.listingId, asset.slot);
    }

    let strategySlot = null;
    try {
      if (listing?.strategyJson) {
        const parsed = JSON.parse(listing.strategyJson);
        strategySlot = parsed.strategy?.slots?.find((s: any) => s.slot === asset.slot) || null;
      }
    } catch {}

    let productPhotos: string[] = [];
    try {
      if (product?.sourceImagesJson) {
        productPhotos = JSON.parse(product.sourceImagesJson);
      }
    } catch {}

    return NextResponse.json({
      asset,
      versions,
      listing,
      product,
      brandProfile,
      strategySlot,
      productPhotos,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await req.json();
    const { layersJson } = body;

    const updated = await updateAsset(params.id, {
      layersJson: typeof layersJson === "string" ? layersJson : JSON.stringify(layersJson),
    });

    return NextResponse.json({ success: true, asset: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
