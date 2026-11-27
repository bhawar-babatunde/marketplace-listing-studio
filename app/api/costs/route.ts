import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { aiLogs } from "@/server/db/schema";
import { desc } from "drizzle-orm";

export async function GET() {
  try {
    const logs = await db.select().from(aiLogs).orderBy(desc(aiLogs.createdAt));

    let totalCost = 0;
    let totalPromptTokens = 0;
    let totalCompletionTokens = 0;
    let totalTokens = 0;
    let fallbackCalls = 0;

    const byModelMap: Record<string, { model: string; count: number; cost: number; tokens: number }> = {};
    const byCallTypeMap: Record<string, { callType: string; count: number; cost: number; tokens: number }> = {};

    for (const log of logs) {
      const cost = Number(log.cost) || 0;
      const pTokens = log.promptTokens || 0;
      const cTokens = log.completionTokens || 0;
      const tTokens = log.totalTokens || pTokens + cTokens;

      totalCost += cost;
      totalPromptTokens += pTokens;
      totalCompletionTokens += cTokens;
      totalTokens += tTokens;

      if (log.usedFallback) fallbackCalls++;

      // By model
      const m = log.model || "unknown";
      if (!byModelMap[m]) {
        byModelMap[m] = { model: m, count: 0, cost: 0, tokens: 0 };
      }
      byModelMap[m].count++;
      byModelMap[m].cost += cost;
      byModelMap[m].tokens += tTokens;

      // By call type
      const ct = log.callType || "text";
      if (!byCallTypeMap[ct]) {
        byCallTypeMap[ct] = { callType: ct, count: 0, cost: 0, tokens: 0 };
      }
      byCallTypeMap[ct].count++;
      byCallTypeMap[ct].cost += cost;
      byCallTypeMap[ct].tokens += tTokens;
    }

    const maxCostPerRun = Number(process.env.MAX_COST_PER_RUN) || 5.0;

    return NextResponse.json({
      summary: {
        totalCost: Number(totalCost.toFixed(5)),
        totalCalls: logs.length,
        totalPromptTokens,
        totalCompletionTokens,
        totalTokens,
        fallbackCalls,
        maxCostPerRun,
      },
      byModel: Object.values(byModelMap).sort((a, b) => b.cost - a.cost),
      byCallType: Object.values(byCallTypeMap).sort((a, b) => b.cost - a.cost),
      recentLogs: logs.slice(0, 100),
    });
  } catch (error: any) {
    console.error("Failed to fetch cost summary:", error);
    return NextResponse.json(
      { error: "Failed to fetch cost summary: " + (error?.message || "Unknown error") },
      { status: 500 }
    );
  }
}
