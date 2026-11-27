import { type Job } from "../../db/schema";
import { executeScaleRun } from "../../services/scale";
import { updateRun } from "../../db/queries";

export async function handleScaleRunJob(
  job: Job,
  updateProgress: (progress: number) => Promise<any>
): Promise<void> {
  const payload = job.payloadJson ? JSON.parse(job.payloadJson) : {};
  const { runId } = payload;

  if (!runId) {
    throw new Error("Scale run job payload missing 'runId'");
  }

  console.log(`[Job:scale_run] Executing Scale runId=${runId}`);

  try {
    await executeScaleRun({
      runId,
      jobId: job.id,
      updateProgress,
    });
    console.log(`[Job:scale_run] Completed Scale runId=${runId}`);
  } catch (err: any) {
    console.error(`[Job:scale_run] Run failed:`, err);
    await updateRun(runId, {
      status: "failed",
      error: err.message || "Scale run execution failed",
      finishedAt: new Date().toISOString(),
    });
    throw err;
  }
}
