import { NextRequest, NextResponse } from "next/server";
import { generatePackagingConcepts } from "@/server/services/packaging";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const concepts = await generatePackagingConcepts(body);
    return NextResponse.json({ concepts });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to generate packaging concepts" },
      { status: 500 }
    );
  }
}
