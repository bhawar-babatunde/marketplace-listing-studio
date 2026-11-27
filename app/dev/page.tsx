"use client";

import React, { useState } from "react";
import { useJob } from "@/hooks/use-job";
import {
  Play,
  RotateCw,
  CheckCircle2,
  XCircle,
  Clock,
  Terminal,
  Database,
  Layers,
  ArrowRight,
} from "lucide-react";

export default function DevPage() {
  const [activeJobId, setActiveJobId] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  const { job, loading, error, isRunning, isCompleted, isFailed, progress } =
    useJob(activeJobId, 800);

  const handleRunTestJob = async () => {
    setSubmitting(true);
    setCreateError(null);

    try {
      const res = await fetch("/api/jobs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "test_job",
          payload: {
            simulation: "5-second-progress-test",
            timestamp: new Date().toISOString(),
          },
        }),
      });

      if (!res.ok) {
        throw new Error("Failed to enqueue job");
      }

      const data = await res.json();
      setActiveJobId(data.id);
    } catch (err: any) {
      setCreateError(err.message || "Failed to start test job");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div>
        <div className="flex items-center gap-2">
          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-mono font-bold bg-primary/10 text-primary">
            HIDDEN DEV ROUTE
          </span>
          <span className="text-xs text-muted-foreground font-mono">/dev</span>
        </div>
        <h1 className="text-2xl font-bold text-foreground tracking-tight mt-1">
          Job Queue & Worker Tester
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Test SQLite job queue polling, progress state updates, and worker communication.
        </p>
      </div>

      {/* Action Card */}
      <div className="bg-card rounded-3xl p-6 border border-border shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-border">
          <div>
            <h2 className="text-base font-bold text-foreground">5-Second Simulation Job</h2>
            <p className="text-xs text-muted-foreground mt-0.5">
              Inserts a <code className="text-primary font-mono font-semibold">test_job</code> into the SQLite jobs table.
              The worker process picks it up within 2 seconds and increments progress every second.
            </p>
          </div>

          <button
            onClick={handleRunTestJob}
            disabled={submitting || isRunning}
            className="flex items-center gap-2 px-6 py-2.5 rounded-full bg-primary hover:bg-primary-hover text-white text-sm font-semibold transition-all shadow-xs disabled:opacity-50 shrink-0"
          >
            {submitting ? (
              <RotateCw className="w-4 h-4 animate-spin" />
            ) : (
              <Play className="w-4 h-4 fill-current" />
            )}
            <span>Run test job</span>
          </button>
        </div>

        {createError && (
          <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center gap-2">
            <XCircle className="w-4 h-4 shrink-0" />
            <span>{createError}</span>
          </div>
        )}

        {/* Job Monitor View */}
        {activeJobId ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-muted-foreground">JOB ID:</span>
                <span className="text-xs font-mono font-medium text-foreground bg-surface px-2.5 py-1 rounded-lg">
                  {activeJobId}
                </span>
              </div>

              {/* Status Badge */}
              <div>
                {isRunning && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                    <RotateCw className="w-3.5 h-3.5 animate-spin" />
                    <span>{job?.status === "pending" ? "Waiting for Worker..." : "Processing..."}</span>
                  </span>
                )}
                {isCompleted && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Completed (100%)</span>
                  </span>
                )}
                {isFailed && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-red-50 text-red-700 border border-red-200">
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Failed</span>
                  </span>
                )}
              </div>
            </div>

            {/* Progress Bar */}
            <div className="space-y-1.5">
              <div className="flex justify-between text-xs font-semibold text-foreground">
                <span>Execution Progress</span>
                <span className="font-mono">{progress}%</span>
              </div>
              <div className="w-full h-3 rounded-full bg-surface overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full transition-all duration-500 ease-out"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>

            {/* Raw Job State Payload */}
            <div className="mt-4">
              <div className="text-xs font-semibold text-muted-foreground mb-1 flex items-center gap-1.5">
                <Terminal className="w-3.5 h-3.5" />
                <span>Live SQLite Job Record:</span>
              </div>
              <pre className="p-4 rounded-2xl bg-surface/50 text-foreground border border-border text-xs font-mono overflow-x-auto">
                {JSON.stringify(job, null, 2)}
              </pre>
            </div>
          </div>
        ) : (
          <div className="text-center py-8 text-muted-foreground text-xs">
            Click <strong>"Run test job"</strong> above to enqueue a simulated 5-second background task.
          </div>
        )}
      </div>

      {/* Queue Diagnostics Card */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-card rounded-3xl p-5 border border-border shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-orange-50 text-primary flex items-center justify-center shrink-0">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Database</p>
            <p className="text-sm font-semibold text-foreground">SQLite + WAL Mode</p>
          </div>
        </div>

        <div className="bg-card rounded-3xl p-5 border border-border shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Poll Interval</p>
            <p className="text-sm font-semibold text-foreground">Every 2 Seconds</p>
          </div>
        </div>

        <div className="bg-card rounded-3xl p-5 border border-border shadow-sm flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <Layers className="w-5 h-5" />
          </div>
          <div>
            <p className="text-[11px] font-bold text-muted-foreground uppercase tracking-wider">Hook</p>
            <p className="text-sm font-semibold text-foreground">useJob(id)</p>
          </div>
        </div>
      </div>
    </div>
  );
}
