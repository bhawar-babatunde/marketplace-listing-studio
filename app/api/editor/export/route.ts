import { NextRequest, NextResponse } from "next/server";
import { exportCanvasImages } from "@/server/services/editor";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { assetId, listingId, dataUrl } = body;

    if (!dataUrl) {
      return NextResponse.json({ error: "dataUrl is required." }, { status: 400 });
    }

    const res = await exportCanvasImages({
      assetId,
      listingId,
      dataUrl,
    });

    return NextResponse.json({ success: true, ...res });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
