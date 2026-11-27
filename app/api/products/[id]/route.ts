import { NextRequest, NextResponse } from "next/server";
import { getProductById, updateProduct, deleteProduct } from "@/server/db/queries";

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const product = await getProductById(params.id);
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }
    return NextResponse.json(product);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const body = await req.json();
    const updated = await updateProduct(params.id, {
      ...body,
      bulletsJson: Array.isArray(body.bullets) ? JSON.stringify(body.bullets) : body.bulletsJson,
      sourceImagesJson: Array.isArray(body.sourceImages)
        ? JSON.stringify(body.sourceImages)
        : body.sourceImagesJson,
      attributesJson: body.attributesJson && typeof body.attributesJson === "object"
        ? JSON.stringify(body.attributesJson)
        : body.attributesJson,
    });
    return NextResponse.json(updated);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const res = await deleteProduct(params.id);
    return NextResponse.json(res);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
