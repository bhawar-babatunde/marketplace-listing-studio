import { NextResponse } from "next/server";
import { getBrandById, updateBrand, deleteBrand } from "@/server/db/queries";
import { getBrandProfile } from "@/server/services/brand";

export async function GET(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const url = new URL(req.url);
    const compact = url.searchParams.get("compact") === "true";

    if (compact) {
      const profile = await getBrandProfile(id);
      return NextResponse.json(profile);
    }

    const brand = await getBrandById(id);
    if (!brand) {
      return NextResponse.json({ error: "Brand not found" }, { status: 404 });
    }

    return NextResponse.json(brand);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PUT(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const body = await req.json();

    const formattedData: any = { ...body };
    if (typeof body.colorsJson === "object") formattedData.colorsJson = JSON.stringify(body.colorsJson);
    if (typeof body.fontsJson === "object") formattedData.fontsJson = JSON.stringify(body.fontsJson);
    if (typeof body.doNotSayJson === "object") formattedData.doNotSayJson = JSON.stringify(body.doNotSayJson);
    if (typeof body.certificationsJson === "object") formattedData.certificationsJson = JSON.stringify(body.certificationsJson);
    if (typeof body.referenceImagesJson === "object") formattedData.referenceImagesJson = JSON.stringify(body.referenceImagesJson);

    const updated = await updateBrand(id, formattedData);
    return NextResponse.json(updated);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    const result = await deleteBrand(id);
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
