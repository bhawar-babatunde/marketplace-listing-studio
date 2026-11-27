import { NextRequest, NextResponse } from "next/server";
import { selectAssetVariant } from "@/server/db/queries";

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const body = await req.json();
    const { slot, assetId } = body;

    if (!slot || !assetId) {
      return NextResponse.json(
        { error: "Slot and assetId are required" },
        { status: 400 }
      );
    }

    const updated = await selectAssetVariant(params.id, slot, assetId);
    return NextResponse.json({ success: true, asset: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
