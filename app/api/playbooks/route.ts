import { NextRequest, NextResponse } from "next/server";
import { getPlaybooks, createPlaybook, getListingById, getProductById } from "@/server/db/queries";

export async function GET() {
  try {
    const rawPlaybooks = await getPlaybooks();

    // Hydrate with listing / product details
    const hydrated = await Promise.all(
      rawPlaybooks.map(async (pb) => {
        let listingInfo = null;
        if (pb.listingId) {
          const listing = await getListingById(pb.listingId);
          if (listing) {
            const product = listing.productId ? await getProductById(listing.productId) : null;
            listingInfo = {
              id: listing.id,
              platform: listing.platform,
              marketplace: listing.marketplace,
              productTitle: product?.title || "Listing",
              brand: "",
            };
          }
        }

        let parsedHypotheses = [];
        try {
          if (pb.hypothesis) {
            const p = JSON.parse(pb.hypothesis);
            parsedHypotheses = Array.isArray(p) ? p : (p.hypotheses || []);
          }
        } catch {
          if (pb.hypothesis) {
            parsedHypotheses = [{ title: "Hypothesis", variable_to_change: pb.hypothesis, rationale: "", metric: "CVR", test_platform: "Amazon Manage Your Experiments", keep_criteria: "" }];
          }
        }

        return {
          ...pb,
          listing: listingInfo,
          hypotheses: parsedHypotheses,
        };
      })
    );

    return NextResponse.json({ playbooks: hydrated });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to fetch playbooks" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { title, templateType, listingId, hypothesis, notes, status } = body;

    if (!title) {
      return NextResponse.json({ error: "Title is required" }, { status: 400 });
    }

    const newPlaybook = await createPlaybook({
      title,
      templateType: templateType || "custom",
      listingId: listingId || null,
      hypothesis: typeof hypothesis === "object" ? JSON.stringify(hypothesis) : hypothesis,
      notes: notes || null,
      status: status || "active",
    });

    return NextResponse.json({ playbook: newPlaybook });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to create playbook" }, { status: 500 });
  }
}
