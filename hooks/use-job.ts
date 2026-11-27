"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { type Job } from "@/server/db/schema";

export function useJob(jobId: string | null, pollInterval = 1000) {
  const [job, setJob] = useState<Job | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const isTerminal = job?.status === "completed" || job?.status === "failed";
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const fetchJob = useCallback(async () => {
    if (!jobId) return;

    try {
      const res = await fetch(`/api/jobs/${jobId}`);
      if (!res.ok) {
        if (res.status === 404) {
          throw new Error("Job not found");
        }
        throw new Error("Failed to load job status");
      }
      const data: Job = await res.json();
      setJob(data);
      setError(null);
    } catch (err: any) {
      setError(err?.message || "Failed to poll job");
    } finally {
      setLoading(false);
    }
  }, [jobId]);

  useEffect(() => {
    if (!jobId) {
      setJob(null);
      setError(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    fetchJob();

    // Setup polling
    const poll = async () => {
      await fetchJob();
    };

    timerRef.current = setInterval(() => {
      // If the latest state was terminal, stop polling
      if (!isTerminal) {
        poll();
      }
    }, pollInterval);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [jobId, fetchJob, isTerminal, pollInterval]);

  return {
    job,
    loading,
    error,
    isRunning: job?.status === "running" || job?.status === "pending",
    isCompleted: job?.status === "completed",
    isFailed: job?.status === "failed",
    progress: job?.progress ?? 0,
    refetch: fetchJob,
  };
}
