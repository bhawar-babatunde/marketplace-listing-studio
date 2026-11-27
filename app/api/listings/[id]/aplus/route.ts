import { NextRequest, NextResponse } from "next/server";
import {
  getListingById,
  getProductById,
  getAplusModules,
  getAssetById,
} from "@/server/db/queries";
import { getBrandProfile } from "@/server/services/brand";
import { DEFAULT_APLUS_SIZES, AplusLayoutType } from "@/server/services/aplus";

export async function GET(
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
    const rawModules = await getAplusModules(params.id);

    // Hydrate each module with image asset details
    const modules = await Promise.all(
      rawModules.map(async (mod) => {
        let copyData = null;
        try {
          if (mod.copyJson) copyData = JSON.parse(mod.copyJson);
        } catch {}

        let imageAsset = null;
        if (mod.imageAssetId) {
          imageAsset = await getAssetById(mod.imageAssetId);
        }

        return {
          id: mod.id,
          position: mod.position,
          moduleType: mod.moduleType,
          copy: copyData,
          imageAssetId: mod.imageAssetId,
          imageAsset,
          createdAt: mod.createdAt,
        };
      })
    );

    return NextResponse.json({
      listingId: listing.id,
      productTitle: product?.title || "",
      brandProfile,
      modules,
      defaultSizes: DEFAULT_APLUS_SIZES,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
