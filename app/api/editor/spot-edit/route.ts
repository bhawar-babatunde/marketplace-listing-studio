import { NextRequest, NextResponse } from "next/server";
import { performSpotEdit } from "@/server/services/editor";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { assetId, singleChange } = body;

    if (!assetId || !singleChange?.trim()) {
      return NextResponse.json(
        { error: "assetId and a singleChange description are required." },
        { status: 400 }
      );
    }

    const newAsset = await performSpotEdit({
      assetId,
      singleChange: singleChange.trim(),
    });

    return NextResponse.json({ success: true, asset: newAsset });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
