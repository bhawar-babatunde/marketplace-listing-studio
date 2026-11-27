import { NextRequest, NextResponse } from "next/server";
import { getAplusModules, upsertAplusModule } from "@/server/db/queries";
import { generateModuleImage, AplusLayoutType } from "@/server/services/aplus";

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string; position: string } }
) {
  try {
    const position = parseInt(params.position, 10);
    if (isNaN(position) || position < 1 || position > 5) {
      return NextResponse.json({ error: "Invalid module position (must be 1 to 5)" }, { status: 400 });
    }

    const body = await req.json();
    const { imageBrief, layoutType, customWidth, customHeight, userNote } = body;

    const existingModules = await getAplusModules(params.id);
    const existing = existingModules.find((m) => m.position === position);

    let copyData: any = {};
    try {
      if (existing?.copyJson) copyData = JSON.parse(existing.copyJson);
    } catch {}

    const brief = imageBrief || copyData.image_brief || `High-end professional photography for Amazon A+ content module ${position}`;

    const res = await generateModuleImage({
      listingId: params.id,
      modulePosition: position,
      imageBrief: brief,
      layoutType: (layoutType as AplusLayoutType) || "premium_desktop",
      customWidth,
      customHeight,
      userNote,
    });

    // Update module with new imageAssetId
    const updated = await upsertAplusModule(params.id, position, {
      moduleType: existing?.moduleType || copyData.module_type || "brand_hero",
      copyJson: existing?.copyJson || JSON.stringify(copyData),
      imageAssetId: res.assetId,
    });

    return NextResponse.json({
      success: true,
      assetId: res.assetId,
      imagePath: res.imagePath,
      module: updated,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
