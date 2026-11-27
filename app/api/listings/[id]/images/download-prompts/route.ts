import { NextRequest, NextResponse } from "next/server";
import { getListingById, getProductById } from "@/server/db/queries";
import { getBrandProfile } from "@/server/services/brand";
import { composeSlotPrompt } from "@/server/services/images";
import { generateAllPromptsMarkdown } from "@/server/ai/providers/manual";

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

    let strategySlots: any[] = [];
    try {
      if (listing.strategyJson) {
        const parsed = JSON.parse(listing.strategyJson);
        strategySlots = parsed.strategy?.slots || [];
      }
    } catch {}

    let referencePhotos: string[] = [];
    try {
      if (product?.sourceImagesJson) {
        referencePhotos = JSON.parse(product.sourceImagesJson);
      }
    } catch {}

    const slotPromptsList: Array<{
      slot: number;
      title: string;
      role?: string;
      prompt: string;
      photosToAttach?: string[];
    }> = [];

    for (let s = 1; s <= 7; s++) {
      const currentSlotStrat = strategySlots.find((item) => item.slot === s);
      const prompt = await composeSlotPrompt({
        slotNumber: s,
        product: product || { title: "Product" },
        strategySlot: currentSlotStrat,
        brandProfile,
        platform: listing.platform || "amazon",
        textMode: (listing.textMode as any) || "textless_for_overlay",
      });

      slotPromptsList.push({
        slot: s,
        title: currentSlotStrat?.headline || (s === 1 ? "Main Product Hero (Pure White)" : `Slot ${s} Visual`),
        role: currentSlotStrat?.aida || (s === 1 ? "hero" : "benefit"),
        prompt,
        photosToAttach: referencePhotos,
      });
    }

    const markdown = generateAllPromptsMarkdown(
      product?.title || "Product",
      slotPromptsList
    );

    return new NextResponse(markdown, {
      status: 200,
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="prompts_${listing.id}.md"`,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
