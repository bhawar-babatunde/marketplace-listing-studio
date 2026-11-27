import { NextRequest, NextResponse } from "next/server";
import { getAplusModules, upsertAplusModule } from "@/server/db/queries";

export async function PUT(
  req: NextRequest,
  { params }: { params: { id: string; position: string } }
) {
  try {
    const position = parseInt(params.position, 10);
    if (isNaN(position) || position < 1 || position > 5) {
      return NextResponse.json({ error: "Invalid module position (must be 1 to 5)" }, { status: 400 });
    }

    const body = await req.json();
    const { copy, imageAssetId } = body;

    const existingModules = await getAplusModules(params.id);
    const existing = existingModules.find((m) => m.position === position);

    const moduleType = copy?.module_type || existing?.moduleType || "brand_hero";

    const updated = await upsertAplusModule(params.id, position, {
      moduleType,
      copyJson: JSON.stringify(copy),
      imageAssetId: imageAssetId !== undefined ? imageAssetId : existing?.imageAssetId,
    });

    return NextResponse.json({ success: true, module: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
