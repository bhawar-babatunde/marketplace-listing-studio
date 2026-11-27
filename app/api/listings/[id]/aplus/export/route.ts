import { NextRequest, NextResponse } from "next/server";
import { exportAplusZip, AplusLayoutType } from "@/server/services/aplus";

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { searchParams } = new URL(req.url);
    const layoutType = (searchParams.get("layoutType") as AplusLayoutType) || "premium_desktop";

    const { buffer, filename } = await exportAplusZip({
      listingId: params.id,
      layoutType,
    });

    return new NextResponse(buffer, {
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
