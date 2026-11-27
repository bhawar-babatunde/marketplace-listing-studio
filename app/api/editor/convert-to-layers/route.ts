import { NextRequest, NextResponse } from "next/server";
import { convertToLayers } from "@/server/services/editor";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { assetId } = body;

    if (!assetId) {
      return NextResponse.json({ error: "assetId is required." }, { status: 400 });
    }

    const res = await convertToLayers(assetId);
    return NextResponse.json({ success: true, layers: res.layers });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
