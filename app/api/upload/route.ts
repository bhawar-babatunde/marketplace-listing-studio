import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import crypto from "crypto";

export async function POST(req: Request) {
  try {
    const formData = await req.formData();
    const files = formData.getAll("file") as File[];
    const subfolder = (formData.get("folder") as string) || "general";

    if (!files || files.length === 0) {
      return NextResponse.json({ error: "No files provided" }, { status: 400 });
    }

    const uploadsDir = path.resolve(process.cwd(), "data/uploads", subfolder);
    fs.mkdirSync(uploadsDir, { recursive: true });

    const uploadedResults: Array<{ originalName: string; url: string; size: number }> = [];

    for (const file of files) {
      const buffer = Buffer.from(await file.arrayBuffer());
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const uniqueFileName = `${crypto.randomUUID().slice(0, 8)}_${safeName}`;
      const filePath = path.join(uploadsDir, uniqueFileName);

      fs.writeFileSync(filePath, buffer);

      uploadedResults.push({
        originalName: file.name,
        url: `/uploads/${subfolder}/${uniqueFileName}`,
        size: file.size,
      });
    }

    return NextResponse.json({
      success: true,
      files: uploadedResults,
      // For convenience when single file uploaded
      url: uploadedResults[0]?.url,
    });
  } catch (err: any) {
    console.error("[Upload API] Error:", err);
    return NextResponse.json({ error: err.message || "Upload failed" }, { status: 500 });
  }
}
