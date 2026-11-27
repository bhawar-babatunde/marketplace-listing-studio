import { NextResponse } from "next/server";
import { globalAiQueue } from "@/server/ai/queue";

export async function GET() {
  const status = globalAiQueue.getStatus();
  return NextResponse.json(status);
}
