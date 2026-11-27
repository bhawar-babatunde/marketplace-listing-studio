import { type Job } from "../../db/schema";

export async function handleTestJob(
  job: Job,
  updateProgress: (pct: number) => Promise<any>
) {
  console.log(`[Job Worker] Starting test job ${job.id}`);

  for (let i = 1; i <= 5; i++) {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    const progress = i * 20;
    await updateProgress(progress);
    console.log(`[Job Worker] Test job ${job.id} progress: ${progress}%`);
  }

  console.log(`[Job Worker] Test job ${job.id} completed successfully.`);
}
