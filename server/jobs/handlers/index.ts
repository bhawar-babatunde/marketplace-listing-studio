import { type Job } from "../../db/schema";
import { handleTestJob } from "./test-job";
import { handleBuildStrategyJob } from "./build-strategy";
import { handleGenerateImagesJob } from "./generate-images";
import { handleScaleRunJob } from "./scale-run";

export type JobHandler = (
  job: Job,
  updateProgress: (progress: number) => Promise<any>
) => Promise<void>;

export const jobHandlers: Record<string, JobHandler> = {
  test_job: handleTestJob,
  build_strategy: handleBuildStrategyJob,
  generate_images: handleGenerateImagesJob,
  scale_run: handleScaleRunJob,
};

export function registerJobHandler(type: string, handler: JobHandler) {
  jobHandlers[type] = handler;
}
