import { NextRequest, NextResponse } from "next/server";
import {
  getListingById,
  getProductById,
  getAssetsByListing,
  getTotalCostForListing,
  getLatestFallbackNotice,
  createJob,
  updateListing,
} from "@/server/db/queries";
import { getImageProviderName } from "@/server/ai/gemini";
import { composeSlotPrompt } from "@/server/services/images";
import { getBrandProfile } from "@/server/services/brand";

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
    const allAssets = await getAssetsByListing(params.id);
    const totalCost = await getTotalCostForListing(params.id);
    const providerName = getImageProviderName();

    let referencePhotos: string[] = [];
    try {
      if (product?.sourceImagesJson) {
        referencePhotos = JSON.parse(product.sourceImagesJson);
      }
    } catch {}

    let strategySlots: any[] = [];
    try {
      if (listing.strategyJson) {
        const parsed = JSON.parse(listing.strategyJson);
        strategySlots = parsed.strategy?.slots || [];
      }
    } catch {}

    // Group assets by slot (1 to 7)
    const slotAssets: Record<number, any[]> = {};
    for (let s = 1; s <= 7; s++) {
      slotAssets[s] = allAssets.filter((a) => a.slot === s);
    }

    // Pre-compose prompts for all 7 slots if user wants to review or copy them
    const slotPrompts: Record<number, string> = {};
    for (let s = 1; s <= 7; s++) {
      const currentSlotStrat = strategySlots.find((item) => item.slot === s);
      slotPrompts[s] = await composeSlotPrompt({
        slotNumber: s,
        product: product || { title: "Product" },
        strategySlot: currentSlotStrat,
        brandProfile,
        platform: listing.platform || "amazon",
        textMode: (listing.textMode as any) || "textless_for_overlay",
      });
    }

    return NextResponse.json({
      listingId: listing.id,
      textMode: listing.textMode || "textless_for_overlay",
      totalCost,
      providerName,
      fallbackNotice: (await getLatestFallbackNotice(params.id))?.notice,
      usedFallback: Boolean((await getLatestFallbackNotice(params.id))?.usedFallback),
      referencePhotos,
      strategySlots,
      slotAssets,
      slotPrompts,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const listing = await getListingById(params.id);
    if (!listing) {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }

    const body = await req.json();
    const { slotsToGenerate, textMode, userNotes } = body;

    if (textMode && textMode !== listing.textMode) {
      await updateListing(params.id, { textMode });
    }

    // Queue 'generate_images' job
    const job = await createJob("generate_images", {
      listingId: params.id,
      slotsToGenerate: slotsToGenerate || [1, 2, 3, 4, 5, 6, 7],
      textMode: textMode || listing.textMode || "textless_for_overlay",
      userNotes: userNotes || {},
    });

    return NextResponse.json({
      success: true,
      jobId: job?.id,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
