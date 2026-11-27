import { NextResponse } from "next/server";
import { extractBrandFromPdf } from "@/server/services/brand";

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const file = formData.get("pdf") as File;

    if (!file) {
      return NextResponse.json({ error: "No PDF file provided" }, { status: 400 });
    }

    if (!file.name.toLowerCase().endsWith(".pdf") && file.type !== "application/pdf") {
      return NextResponse.json(
        { error: "Invalid file type. Please upload a PDF brand guidelines document." },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    console.log(`[Brand PDF API] Received PDF upload: ${file.name} (${(buffer.length / 1024).toFixed(1)} KB)`);

    const extractedData = await extractBrandFromPdf(buffer, file.name);

    return NextResponse.json({
      success: true,
      data: extractedData,
    });
  } catch (err: any) {
    console.error("[Brand PDF API] Error during extraction:", err);
    return NextResponse.json(
      {
        success: false,
        error: err.message || "Failed to parse brand guidelines PDF.",
      },
      { status: 500 }
    );
  }
}
