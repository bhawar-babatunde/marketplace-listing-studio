import { NextResponse } from "next/server";
import { getBrands, createBrand } from "@/server/db/queries";

export async function GET() {
  try {
    const brandsList = await getBrands();
    return NextResponse.json(brandsList);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      name,
      tagline,
      logoPath,
      colorsJson,
      fontsJson,
      voiceNotes,
      doNotSayJson,
      certificationsJson,
      logoRules,
      photographyStyle,
      guidelinesPdfPath,
      referenceImagesJson,
    } = body;

    if (!name || !name.trim()) {
      return NextResponse.json({ error: "Brand name is required" }, { status: 400 });
    }

    const brand = await createBrand({
      name: name.trim(),
      tagline: tagline || null,
      logoPath: logoPath || null,
      colorsJson: typeof colorsJson === "object" ? JSON.stringify(colorsJson) : colorsJson || null,
      fontsJson: typeof fontsJson === "object" ? JSON.stringify(fontsJson) : fontsJson || null,
      voiceNotes: voiceNotes || null,
      doNotSayJson: typeof doNotSayJson === "object" ? JSON.stringify(doNotSayJson) : doNotSayJson || null,
      certificationsJson: typeof certificationsJson === "object" ? JSON.stringify(certificationsJson) : certificationsJson || null,
      logoRules: logoRules || null,
      photographyStyle: photographyStyle || null,
      guidelinesPdfPath: guidelinesPdfPath || null,
      referenceImagesJson: typeof referenceImagesJson === "object" ? JSON.stringify(referenceImagesJson) : referenceImagesJson || null,
    });

    return NextResponse.json(brand, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
