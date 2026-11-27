import { type Job } from "../../db/schema";
import { executeGenerateImagesPipeline } from "../../services/images";

export async function handleGenerateImagesJob(
  job: Job,
  updateProgress: (progress: number) => Promise<any>
): Promise<void> {
  const payload = job.payloadJson ? JSON.parse(job.payloadJson) : {};
  const { listingId, slotsToGenerate, textMode, userNotes } = payload;

  if (!listingId) {
    throw new Error("Job payload missing required 'listingId'");
  }

  console.log(`[Job:generate_images] Generating visual assets for listing=${listingId}`);

  await executeGenerateImagesPipeline({
    listingId,
    slotsToGenerate: slotsToGenerate || [1, 2, 3, 4, 5, 6, 7],
    textMode: textMode || "textless_for_overlay",
    userNotes: userNotes || {},
    jobId: job.id,
    updateProgress,
  });

  console.log(`[Job:generate_images] Successfully generated images for listing=${listingId}`);
}
