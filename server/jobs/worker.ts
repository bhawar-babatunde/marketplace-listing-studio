import {
  getNextPendingJob,
  startJob,
  updateJobProgress,
  completeJob,
  failJob,
} from "../db/queries";
import { jobHandlers } from "./handlers";
import { runMigrations } from "../db/migrate";
import { reloadEnv, writeWorkerStatus } from "../utils/env";

// 1. Load environment variables from .env on startup
reloadEnv();

// Run migrations on worker startup to ensure DB schema is always up to date
try {
  runMigrations();
} catch (e) {
  console.error("[Worker] Warning: migration check failed:", e);
}

const isMock = process.env.MOCK_AI === "true" || !process.env.GEMINI_API_KEY;

console.log("==================================================");
console.log("  Listing Studio Background Job Worker");
console.log("==================================================");
// Exact requirement: "Worker started, MOCK_AI=false" (or true)
console.log(`Worker started, MOCK_AI=${process.env.MOCK_AI === "true"}`);
console.log(`[Worker] Gemini API Key present: ${Boolean(process.env.GEMINI_API_KEY)}`);
console.log(`[Worker] Operating Mode: ${isMock ? "MOCK" : "LIVE"}`);
console.log("[Worker] Polling jobs table every 2 seconds...");

writeWorkerStatus({
  active: true,
  startedAt: new Date().toISOString(),
  mockAi: isMock,
  mode: isMock ? "MOCK" : "LIVE",
});

let isShuttingDown = false;
let isProcessing = false;

async function processQueue() {
  if (isShuttingDown || isProcessing) return;

  try {
    // Re-read .env dynamically so any changes in Settings are picked up immediately
    reloadEnv();
    const currentMock = process.env.MOCK_AI === "true" || !process.env.GEMINI_API_KEY;
    writeWorkerStatus({
      active: true,
      mockAi: currentMock,
      mode: currentMock ? "MOCK" : "LIVE",
    });

    const job = await getNextPendingJob();
    if (!job) {
      return;
    }

    isProcessing = true;
    console.log(
      `[Worker] Found pending job [${job.id}] of type '${job.type}' (MOCK_AI=${process.env.MOCK_AI === "true"})`
    );
    writeWorkerStatus({ currentJobId: job.id });

    await startJob(job.id);

    const handler = jobHandlers[job.type];
    if (!handler) {
      throw new Error(`No registered handler for job type: ${job.type}`);
    }

    await handler(job, async (progress: number) => {
      await updateJobProgress(job.id, progress);
    });

    await completeJob(job.id);
    console.log(`[Worker] Job [${job.id}] completed successfully.`);
    writeWorkerStatus({ currentJobId: null, lastCompletedJobId: job.id });
  } catch (error: any) {
    console.error("[Worker] Error processing job:", error);
    writeWorkerStatus({ currentJobId: null });
    // In case of error, if we were processing a job, mark it as failed
    try {
      const pendingOrRunning = await getNextPendingJob();
      if (pendingOrRunning) {
        await failJob(pendingOrRunning.id, error?.message || "Unknown error occurred");
      }
    } catch (dbErr) {
      console.error("[Worker] Could not update failed job status:", dbErr);
    }
  } finally {
    isProcessing = false;
  }
}

// Start polling loop every 2 seconds
const intervalId = setInterval(processQueue, 2000);

process.on("SIGINT", () => {
  console.log("\n[Worker] Shutting down job worker...");
  isShuttingDown = true;
  clearInterval(intervalId);
  writeWorkerStatus({ active: false });
  process.exit(0);
});

process.on("SIGTERM", () => {
  console.log("\n[Worker] Received SIGTERM, exiting...");
  isShuttingDown = true;
  clearInterval(intervalId);
  writeWorkerStatus({ active: false });
  process.exit(0);
});
