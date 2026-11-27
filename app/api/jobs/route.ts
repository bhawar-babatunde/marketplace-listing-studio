import { NextResponse } from "next/server";
import { createJob } from "@/server/db/queries";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { type, payload } = body;

    if (!type) {
      return NextResponse.json({ error: "Job type is required" }, { status: 400 });
    }

    const job = await createJob(type, payload);
    return NextResponse.json(job, { status: 201 });
  } catch (error: any) {
    return NextResponse.json(
      { error: error?.message || "Failed to create job" },
      { status: 500 }
    );
  }
}
