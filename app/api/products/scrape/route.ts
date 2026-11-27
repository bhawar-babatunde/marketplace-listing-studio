import { NextRequest, NextResponse } from "next/server";
import { getProductProvider } from "@/server/providers/product";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { identifier, marketplace } = body;

    if (!identifier || !identifier.trim()) {
      return NextResponse.json(
        { error: "Product ASIN or URL is required" },
        { status: 400 }
      );
    }

    const provider = getProductProvider("scraper");
    const result = await provider.fetch({
      identifier: identifier.trim(),
      marketplace: marketplace || "IN",
    });

    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        blocked: true,
        message: "Amazon blocked this request. Paste the details manually instead",
        error: err.message,
      },
      { status: 200 }
    );
  }
}
