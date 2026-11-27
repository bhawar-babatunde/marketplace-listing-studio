import { NextRequest, NextResponse } from "next/server";
import { performBackgroundRemoval } from "@/server/services/editor";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { imagePath, imageBase64 } = body;

    if (!imagePath && !imageBase64) {
      return NextResponse.json(
        { error: "imagePath or imageBase64 is required." },
        { status: 400 }
      );
    }

    const res = await performBackgroundRemoval({
      imagePath,
      imageBase64,
    });

    return NextResponse.json({ success: true, ...res });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
