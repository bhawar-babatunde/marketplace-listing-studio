import { type Job } from "../../db/schema";
import { executeBuildStrategyPipeline } from "../../services/strategy";

export async function handleBuildStrategyJob(
  job: Job,
  updateProgress: (progress: number) => Promise<any>
): Promise<void> {
  const payload = job.payloadJson ? JSON.parse(job.payloadJson) : {};
  const { listingId, productId, lockedSlots } = payload;

  console.log(`[Job:build_strategy] Starting strategy build for listing=${listingId}, product=${productId}`);

  await executeBuildStrategyPipeline({
    listingId,
    productId,
    lockedSlots,
    jobId: job.id,
    updateProgress,
  });

  console.log(`[Job:build_strategy] Successfully completed strategy generation for listing=${listingId}`);
}
