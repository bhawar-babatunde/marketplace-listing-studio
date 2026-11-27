import { NextRequest, NextResponse } from "next/server";
import { getProductById, createJob, getListingsByProduct } from "@/server/db/queries";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const productId = searchParams.get("productId");

    if (!productId) {
      return NextResponse.json({ error: "productId is required" }, { status: 400 });
    }

    const product = await getProductById(productId);
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    // Check if any listing for this product has strategy
    const listings = await getListingsByProduct(productId);
    const listingWithStrategy = listings.find((l) => l.strategyJson);

    let strategy = null;
    if (listingWithStrategy?.strategyJson) {
      try {
        strategy = JSON.parse(listingWithStrategy.strategyJson);
      } catch {
        strategy = null;
      }
    }

    return NextResponse.json({
      product,
      strategy,
      listingId: listingWithStrategy?.id || null,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { productId, listingId } = body;

    if (!productId) {
      return NextResponse.json({ error: "productId is required" }, { status: 400 });
    }

    const product = await getProductById(productId);
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    // Create a job for build_strategy
    const job = await createJob("build_strategy", {
      productId,
      listingId: listingId || null,
    });

    return NextResponse.json({ success: true, jobId: job.id });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
