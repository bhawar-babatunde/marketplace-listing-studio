import { NextRequest, NextResponse } from "next/server";
import {
  getRuns,
  createRun,
  createJob,
  getListingById,
  getProductById,
} from "@/server/db/queries";
import { ScaleRunPayload } from "@/server/services/scale";

export async function GET() {
  try {
    const rawRuns = await getRuns();

    const hydratedRuns = await Promise.all(
      rawRuns.map(async (r) => {
        let masterListing = null;
        let masterProduct = null;
        if (r.masterListingId) {
          masterListing = await getListingById(r.masterListingId);
          if (masterListing?.productId) {
            masterProduct = await getProductById(masterListing.productId);
          }
        }

        let targetData = null;
        try {
          if (r.targetJson) targetData = JSON.parse(r.targetJson);
        } catch {}

        let resultsData = null;
        try {
          if (r.resultsJson) resultsData = JSON.parse(r.resultsJson);
        } catch {}

        return {
          id: r.id,
          tool: r.tool,
          masterListingId: r.masterListingId,
          masterTitle: masterProduct?.title || "Master Product",
          targetData,
          resultsData,
          status: r.status,
          progress: r.progress,
          cost: r.cost,
          error: r.error,
          createdAt: r.createdAt,
          finishedAt: r.finishedAt,
        };
      })
    );

    return NextResponse.json({ runs: hydratedRuns });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body: ScaleRunPayload = await req.json();
    const { tool, masterListingId, targets, extraInstructions } = body;

    if (!tool || !masterListingId || !targets || targets.length === 0) {
      return NextResponse.json(
        { error: "Missing required fields: tool, masterListingId, and at least one target." },
        { status: 400 }
      );
    }

    const masterListing = await getListingById(masterListingId);
    if (!masterListing) {
      return NextResponse.json({ error: "Master listing not found" }, { status: 404 });
    }

    // 1. Create Run in DB
    const run = await createRun({
      tool,
      masterListingId,
      targetJson: JSON.stringify({
        tool,
        masterListingId,
        targets,
        extraInstructions,
      }),
      status: "pending",
      progress: 0,
    });

    if (!run) throw new Error("Failed to create run record");

    // 2. Enqueue background job 'scale_run'
    const job = await createJob("scale_run", {
      runId: run.id,
    });

    return NextResponse.json({
      success: true,
      runId: run.id,
      jobId: job.id,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
