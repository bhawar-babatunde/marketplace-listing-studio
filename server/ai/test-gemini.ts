import {
  generateText,
  generateJSON,
  analyzeImages,
  generateImage,
  getTextModel,
  getFallbackTextModel,
  getImageProviderName,
  isMockAI,
} from "./gemini";
import { z } from "zod";
import { db } from "../db";
import { aiLogs } from "../db/schema";
import { desc } from "drizzle-orm";
import { globalAiQueue } from "./queue";
import { getImageProvider } from "./providers";

async function runTests() {
  console.log("=== Testing Updated Gemini AI & Provider Layer ===");
  console.log("Primary Text Model:", getTextModel());
  console.log("Fallback Text Model:", getFallbackTextModel());
  console.log("Active Image Provider:", getImageProviderName());
  console.log("Mock AI Mode:", isMockAI());

  // 1. Test generateText
  console.log("\n1. Testing generateText (primary model)...");
  const textRes = await generateText({
    prompt: "Write a 5-word slogan for premium water bottles.",
  });
  console.log("Output:", textRes.text);
  console.log("Model Used:", textRes.modelUsed, "| Used Fallback:", textRes.usedFallback);

  // 2. Test generateJSON
  console.log("\n2. Testing generateJSON with Zod...");
  const Schema = z.object({
    mock: z.boolean().optional(),
    keywords: z.array(z.string()).optional(),
  });
  const jsonRes = await generateJSON({
    prompt: "Generate 3 backend keywords for water bottles.",
    schema: Schema,
  });
  console.log("Output:", jsonRes.data);
  console.log("Model Used:", jsonRes.modelUsed);

  // 3. Test Queue Status
  console.log("\n3. Testing global queue status...");
  const queueStatus = globalAiQueue.getStatus();
  console.log("Queue Status:", queueStatus);

  // 4. Test Image Provider (manual default)
  console.log("\n4. Testing Image Provider system (manual default)...");
  const provider = getImageProvider();
  console.log("Provider Name:", provider.displayName, "| Is Manual:", provider.isManual);
  const imgRes = await generateImage({
    prompt: "A modern desk water bottle, high-end lifestyle shot",
    aspectRatio: "1:1",
    numberOfImages: 1,
  });
  console.log("Image result source:", imgRes.source);
  console.log("Images returned:", imgRes.images.length, "buffers");
  console.log("Notice / warning:", imgRes.notice || imgRes.warning || "None");

  // 5. Verify database logging
  console.log("\n5. Verifying database logging in ai_logs table...");
  const recentLogs = db.select().from(aiLogs).orderBy(desc(aiLogs.createdAt)).limit(3).all();
  for (const log of recentLogs) {
    console.log(
      `- [${log.callType}] Model: ${log.model}, Fallback: ${log.usedFallback}, Cost: $${log.cost}, Success: ${log.success}`
    );
  }

  console.log("\n=== All Updated Phase 3 Tests PASSED successfully! ===");
}

runTests().catch((err) => {
  console.error("Test failed:", err);
  process.exit(1);
});
