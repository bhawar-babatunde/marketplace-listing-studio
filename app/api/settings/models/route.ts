import { NextResponse } from "next/server";
import { listAvailableModels } from "@/server/ai/gemini";

export async function GET() {
  try {
    const data = await listAvailableModels();
    return NextResponse.json({
      success: true,
      ...data,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: err.message || "Failed to fetch available models",
      },
      { status: 400 }
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const userApiKey = typeof body?.apiKey === "string" && body.apiKey.trim().length > 0 && !body.apiKey.startsWith("••")
      ? body.apiKey.trim()
      : undefined;

    const data = await listAvailableModels(userApiKey);
    return NextResponse.json({
      success: true,
      ...data,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: err.message || "Failed to fetch available models",
      },
      { status: 400 }
    );
  }
}
