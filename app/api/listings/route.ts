import { NextRequest, NextResponse } from "next/server";
import { getListings, getListingsByProduct, createListing, getProductById } from "@/server/db/queries";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const productId = searchParams.get("productId");

    const allListings = productId
      ? await getListingsByProduct(productId)
      : await getListings();

    const hydratedListings = await Promise.all(
      allListings.map(async (l) => {
        let product = null;
        if (l.productId) {
          product = await getProductById(l.productId);
        }
        return {
          ...l,
          product,
        };
      })
    );

    return NextResponse.json(hydratedListings);
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();

    if (!body.productId) {
      return NextResponse.json({ error: "productId is required" }, { status: 400 });
    }

    const newListing = await createListing({
      productId: body.productId,
      platform: body.platform || "amazon",
      marketplace: body.marketplace || "IN",
      language: body.language || "en",
      status: "draft",
      strategyJson: null,
      copyJson: null,
    });

    return NextResponse.json(newListing, { status: 201 });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
