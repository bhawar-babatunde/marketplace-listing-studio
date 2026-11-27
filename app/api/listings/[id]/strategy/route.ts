import { NextRequest, NextResponse } from "next/server";
import { getListingById, updateListing, createJob } from "@/server/db/queries";

export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const listing = await getListingById(params.id);
    if (!listing) {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }

    let strategy = null;
    if (listing.strategyJson) {
      try {
        strategy = JSON.parse(listing.strategyJson);
      } catch {
        strategy = null;
      }
    }

    return NextResponse.json({ strategy, listingId: listing.id });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// Update strategy (e.g. edit slot headline, concept, reorder, lock/unlock)
export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const listing = await getListingById(params.id);
    if (!listing) {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }

    const body = await req.json();
    const strategyData = body.strategy || body;

    const updated = await updateListing(params.id, {
      strategyJson: JSON.stringify(strategyData),
    });

    return NextResponse.json({ success: true, listing: updated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

// Trigger build_strategy job for this listing
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const listing = await getListingById(params.id);
    if (!listing) {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }

    const body = await req.json().catch(() => ({}));
    const lockedSlots = body.lockedSlots || [];

    const job = await createJob("build_strategy", {
      listingId: listing.id,
      productId: listing.productId,
      lockedSlots,
    });

    return NextResponse.json({ success: true, jobId: job.id });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
