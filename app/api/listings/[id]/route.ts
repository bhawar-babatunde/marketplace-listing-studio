import { NextRequest, NextResponse } from "next/server";
import { getListingById, updateListing, getProductById, getBrandById } from "@/server/db/queries";

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const listing = await getListingById(params.id);
    if (!listing) {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }

    const product = listing.productId ? await getProductById(listing.productId) : null;
    const brand = product?.brandId ? await getBrandById(product.brandId) : null;

    return NextResponse.json({
      ...listing,
      product,
      brand,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const body = await req.json();
    const updated = await updateListing(params.id, body);
    return NextResponse.json(updated);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
