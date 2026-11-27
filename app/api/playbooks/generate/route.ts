import { NextRequest, NextResponse } from "next/server";
import { generatePlaybookHypothesesForListing, PLAYBOOK_TEMPLATES } from "@/server/services/playbook";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { listingId } = body;

    if (!listingId) {
      return NextResponse.json({ error: "listingId is required" }, { status: 400 });
    }

    const result = await generatePlaybookHypothesesForListing(listingId);
    return NextResponse.json(result);
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to generate hypotheses" },
      { status: 500 }
    );
  }
}
