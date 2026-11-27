import { NextRequest, NextResponse } from "next/server";
import {
  getListingById,
  upsertAplusModule,
} from "@/server/db/queries";
import {
  generateAplusPlan,
  generateModuleImage,
  AplusLayoutType,
} from "@/server/services/aplus";

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const listing = await getListingById(params.id);
    if (!listing) {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }

    const body = await req.json().catch(() => ({}));
    const layoutType: AplusLayoutType = body.layoutType || "premium_desktop";
    const generateImagesImmediately: boolean = body.generateImages !== false;

    // Step 1: Generate 5-module plan using prompt 6.8
    const planModules = await generateAplusPlan({ listingId: params.id });

    // Step 2: Save modules to database and optionally generate images
    const savedModules = [];

    for (const modData of planModules) {
      let imageAssetId: string | null = null;

      if (generateImagesImmediately) {
        try {
          const imgRes = await generateModuleImage({
            listingId: params.id,
            modulePosition: modData.position,
            imageBrief: modData.image_brief,
            layoutType,
          });
          imageAssetId = imgRes.assetId;
        } catch (imgErr) {
          console.warn(`[Aplus] Image generation failed for module ${modData.position}:`, imgErr);
        }
      }

      const savedMod = await upsertAplusModule(params.id, modData.position, {
        moduleType: modData.module_type,
        copyJson: JSON.stringify(modData),
        imageAssetId,
      });

      savedModules.push(savedMod);
    }

    return NextResponse.json({
      success: true,
      modules: savedModules,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
