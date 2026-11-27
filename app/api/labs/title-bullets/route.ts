import { NextRequest, NextResponse } from "next/server";
import { generateListingCopy } from "@/server/services/copy";
import { getProducts, createProduct } from "@/server/db/queries";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    let { productId, title, brand, category, marketplace = "IN", fieldToRegenerate = "all", currentCopy } = body;

    // If no existing product selected, create a quick temp or ad-hoc product
    if (!productId && title) {
      const created = await createProduct({
        title,
        brandId: null,
        asin: null,
        marketplace,
        country: marketplace,
        sourceType: "manual",
        platformIdsJson: null,
        bulletsJson: null,
        description: null,
        category: category || "General",
        attributesJson: null,
        price: null,
        reviewsText: null,
        competitorsJson: null,
        sourceImagesJson: null,
      });
      productId = created.id;
    }

    if (!productId) {
      return NextResponse.json({ error: "Product selection or title is required" }, { status: 400 });
    }

    const copyResult = await generateListingCopy({
      productId,
      fieldToRegenerate,
      currentCopy,
    });

    return NextResponse.json({ success: true, copyResult });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
