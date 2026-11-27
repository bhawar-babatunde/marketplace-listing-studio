import { NextRequest, NextResponse } from "next/server";
import { generateListingExportZip } from "@/server/services/export";

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { searchParams } = new URL(req.url);
    const { buffer, filename, meta } = await generateListingExportZip(params.id);

    if (searchParams.get("meta") === "true") {
      return NextResponse.json(meta);
    }

    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": buffer.length.toString(),
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to generate export zip" },
      { status: 500 }
    );
  }
}
