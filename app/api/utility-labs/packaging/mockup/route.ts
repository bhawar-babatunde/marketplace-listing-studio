import { NextRequest, NextResponse } from "next/server";
import { generatePackagingMockup } from "@/server/services/packaging";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { prompt } = body;
    if (!prompt) {
      return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
    }

    const imageUrl = await generatePackagingMockup(prompt);
    return NextResponse.json({ imageUrl });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to generate mockup image" },
      { status: 500 }
    );
  }
}
