"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import {
  DollarSign,
  Activity,
  Cpu,
  Zap,
  RotateCcw,
  RefreshCw,
  Clock,
  ShieldCheck,
  AlertTriangle,
  ChevronRight,
  Filter,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { EmptyState } from "@/components/ui/empty-state";
import { SkeletonCard, SkeletonTableRows } from "@/components/ui/skeleton";

interface CostSummaryData {
  summary: {
    totalCost: number;
    totalCalls: number;
    totalPromptTokens: number;
    totalCompletionTokens: number;
    totalTokens: number;
    fallbackCalls: number;
    maxCostPerRun: number;
  };
  byModel: Array<{
    model: string;
    count: number;
    cost: number;
    tokens: number;
  }>;
  byCallType: Array<{
    callType: string;
    count: number;
    cost: number;
    tokens: number;
  }>;
  recentLogs: Array<{
    id: string;
    runId?: string | null;
    jobId?: string | null;
    callType: string;
    model: string;
    usedFallback: boolean;
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    cost: number;
    success: boolean;
    error?: string | null;
    createdAt: string;
  }>;
}

export default function CostSummaryPage() {
  const [data, setData] = useState<CostSummaryData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterModel, setFilterModel] = useState<string>("all");

  const loadData = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch("/api/costs");
      if (!res.ok) throw new Error("Failed to load cost summary");
      const json = await res.json();
      setData(json);
    } catch (err: any) {
      setError(err?.message || "Failed to load cost summary");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    document.title = "Cost & Usage Summary | Listing Studio";
    loadData();
  }, []);

  const logs = data?.recentLogs || [];
  const filteredLogs = filterModel === "all" ? logs : logs.filter((l) => l.model === filterModel);

  return (
    <div className="space-y-6 max-w-6xl mx-auto p-6 sm:p-8">
      {/* Breadcrumb & Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground mb-1">
            <Link href="/catalog/products" className="hover:text-foreground transition-colors">
              Studio
            </Link>
            <ChevronRight className="w-3.5 h-3.5 text-muted-foreground/60" />
            <span className="text-foreground font-semibold">Cost & Usage Summary</span>
          </div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight">AI Cost & Usage Summary</h1>
          <p className="text-xs text-muted-foreground mt-1">
            Real-time token telemetry, Gemini model expenditures, and budget guardrail enforcement.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={loadData} disabled={loading}>
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh Telemetry</span>
          </Button>
          <Link href="/settings">
            <Button variant="ghost" size="sm">
              Settings & Budget
            </Button>
          </Link>
        </div>
      </div>

      {/* Budget Guardrail Info Card */}
      {data && (
        <div className="rounded-2xl border border-primary/20 bg-primary-light/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-primary-light text-primary border border-primary/20 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div>
              <p className="text-xs font-bold text-foreground">
                Active Budget Guardrail: ${data.summary.maxCostPerRun.toFixed(2)} Max Cost Per Run
              </p>
              <p className="text-[11px] text-muted-foreground">
                Set via <code className="font-mono text-primary">MAX_COST_PER_RUN</code> in your environment.
              </p>
            </div>
          </div>
          <Badge variant="default" size="sm">
            Budget Enforced
          </Badge>
        </div>
      )}

      {loading && !data ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-destructive/20 bg-destructive-light/40 p-6 text-center">
          <p className="text-xs font-semibold text-destructive">{error}</p>
          <Button variant="secondary" size="sm" onClick={loadData} className="mt-3">
            Try again
          </Button>
        </div>
      ) : data ? (
        <>
          {/* Key Stat Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Total Spend */}
            <div className="bg-card rounded-2xl p-5 border border-border shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                  Total Spend
                </span>
                <div className="w-8 h-8 rounded-xl bg-primary-light text-primary border border-primary/20 flex items-center justify-center">
                  <DollarSign className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-4">
                <div className="text-2xl font-extrabold text-foreground tracking-tight">
                  ${data.summary.totalCost.toFixed(4)}
                </div>
                <p className="text-[11px] text-muted-foreground mt-1">
                  Across {data.summary.totalCalls} total Gemini API calls
                </p>
              </div>
            </div>

            {/* Total Tokens */}
            <div className="bg-card rounded-2xl p-5 border border-border shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                  Total Tokens
                </span>
                <div className="w-8 h-8 rounded-xl bg-primary-light text-primary border border-primary/20 flex items-center justify-center">
                  <Activity className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-4">
                <div className="text-2xl font-extrabold text-foreground tracking-tight">
                  {data.summary.totalTokens.toLocaleString()}
                </div>
                <p className="text-[11px] text-muted-foreground mt-1">
                  {data.summary.totalPromptTokens.toLocaleString()} prompt • {data.summary.totalCompletionTokens.toLocaleString()} completion
                </p>
              </div>
            </div>

            {/* Total Invocations */}
            <div className="bg-card rounded-2xl p-5 border border-border shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                  API Calls
                </span>
                <div className="w-8 h-8 rounded-xl bg-primary-light text-primary border border-primary/20 flex items-center justify-center">
                  <Cpu className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-4">
                <div className="text-2xl font-extrabold text-foreground tracking-tight">
                  {data.summary.totalCalls}
                </div>
                <p className="text-[11px] text-muted-foreground mt-1">
                  Strategy, Copy, Vision QA, A+, Scale
                </p>
              </div>
            </div>

            {/* Fallback Invocations */}
            <div className="bg-card rounded-2xl p-5 border border-border shadow-xs flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-muted-foreground uppercase tracking-wider">
                  Fallback Activations
                </span>
                <div className="w-8 h-8 rounded-xl bg-primary-light text-primary border border-primary/20 flex items-center justify-center">
                  <RotateCcw className="w-4 h-4" />
                </div>
              </div>
              <div className="mt-4">
                <div className="text-2xl font-extrabold text-foreground tracking-tight">
                  {data.summary.fallbackCalls}
                </div>
                <p className="text-[11px] text-muted-foreground mt-1">
                  Seamless fallback chain switches
                </p>
              </div>
            </div>
          </div>

          {/* Model Breakdown Cards */}
          <div className="bg-card rounded-2xl p-6 border border-border shadow-xs space-y-4">
            <h2 className="text-sm font-bold text-foreground flex items-center gap-2">
              <Cpu className="w-4 h-4 text-primary" />
              <span>Spend & Tokens by Model</span>
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {data.byModel.map((item) => (
                <div
                  key={item.model}
                  className="p-4 rounded-xl border border-border bg-surface hover:bg-surface-hover transition-colors flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-bold text-foreground font-mono truncate" title={item.model}>
                        {item.model}
                      </span>
                      <Badge variant="neutral" size="sm">
                        {item.count} calls
                      </Badge>
                    </div>
                    <p className="text-[11px] text-muted-foreground">
                      {item.tokens.toLocaleString()} tokens
                    </p>
                  </div>
                  <div className="mt-3 pt-3 border-t border-border flex items-center justify-between text-xs">
                    <span className="text-muted-foreground">Cost:</span>
                    <span className="font-bold text-primary font-mono">${item.cost.toFixed(4)}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Detailed Call Log Table */}
          <div className="bg-card rounded-2xl border border-border shadow-xs overflow-hidden">
            <div className="p-5 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface/50">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-primary" />
                <h3 className="text-sm font-bold text-foreground">Recent AI Telemetry Logs</h3>
                <Badge variant="neutral" size="sm">
                  {filteredLogs.length} entries
                </Badge>
              </div>

              {/* Filter */}
              <div className="flex items-center gap-2 text-xs">
                <Filter className="w-3.5 h-3.5 text-muted-foreground" />
                <span className="text-muted-foreground">Model:</span>
                <select
                  value={filterModel}
                  onChange={(e) => setFilterModel(e.target.value)}
                  className="rounded-lg border border-input bg-card px-2.5 py-1 text-xs text-foreground focus:ring-1 focus:ring-primary focus:outline-hidden"
                >
                  <option value="all">All Models</option>
                  {data.byModel.map((m) => (
                    <option key={m.model} value={m.model}>
                      {m.model}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {filteredLogs.length === 0 ? (
              <EmptyState
                icon={Activity}
                title="No telemetry records found"
                description="AI calls will automatically record token counts, models, and costs in this ledger."
              />
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Time</TableHead>
                    <TableHead>Call Type</TableHead>
                    <TableHead>Model</TableHead>
                    <TableHead>Tokens (Prompt / Comp)</TableHead>
                    <TableHead>Cost</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredLogs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="font-mono text-[11px] text-muted-foreground whitespace-nowrap">
                        {log.createdAt ? new Date(log.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" }) : "just now"}
                      </TableCell>
                      <TableCell>
                        <span className="font-semibold text-xs uppercase tracking-wider text-muted-foreground">
                          {log.callType}
                        </span>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono text-xs font-semibold text-foreground truncate max-w-[180px]" title={log.model}>
                            {log.model}
                          </span>
                          {log.usedFallback && (
                            <Badge variant="warning" size="sm">
                              Fallback
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="font-mono text-xs">
                        <span className="text-foreground font-medium">{log.totalTokens || (log.promptTokens + log.completionTokens)}</span>{" "}
                        <span className="text-[10px] text-muted-foreground">
                          ({log.promptTokens} / {log.completionTokens})
                        </span>
                      </TableCell>
                      <TableCell className="font-mono font-bold text-xs text-primary">
                        ${Number(log.cost || 0).toFixed(5)}
                      </TableCell>
                      <TableCell>
                        {log.success ? (
                          <Badge variant="success" size="sm">
                            Success
                          </Badge>
                        ) : (
                          <Badge variant="destructive" size="sm" title={log.error || undefined}>
                            Failed
                          </Badge>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </div>
        </>
      ) : null}
    </div>
  );
}
