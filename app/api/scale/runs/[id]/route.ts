import { NextRequest, NextResponse } from "next/server";
import {
  getRunById,
  deleteRun,
  getListingById,
  getProductById,
} from "@/server/db/queries";

export async function GET(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const run = await getRunById(params.id);
    if (!run) {
      return NextResponse.json({ error: "Run not found" }, { status: 404 });
    }

    let masterListing = null;
    let masterProduct = null;
    if (run.masterListingId) {
      masterListing = await getListingById(run.masterListingId);
      if (masterListing?.productId) {
        masterProduct = await getProductById(masterListing.productId);
      }
    }

    let targetData = null;
    try {
      if (run.targetJson) targetData = JSON.parse(run.targetJson);
    } catch {}

    let resultsData = null;
    try {
      if (run.resultsJson) resultsData = JSON.parse(run.resultsJson);
    } catch {}

    return NextResponse.json({
      run: {
        ...run,
        masterTitle: masterProduct?.title || "Master Product",
        targetData,
        resultsData,
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    await deleteRun(params.id);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
