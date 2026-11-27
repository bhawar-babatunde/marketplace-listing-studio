"use client";

import React, { useState, useEffect } from "react";
import { Clock, ExternalLink, Sparkles, FolderOpen, RefreshCw } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/ui/empty-state";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface RecentWorkItem {
  id: string;
  title: string;
  marketplace: string;
  platform: string;
  type: "listing" | "run" | "product";
  status?: string;
  asin?: string;
  updatedAt: string;
  timeAgo: string;
  href: string;
  isDemo: boolean;
}

export default function RecentWorkPage() {
  const [items, setItems] = useState<RecentWorkItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchRecentWork = async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch("/api/recent-work");
      if (!res.ok) throw new Error("Failed to fetch recent work from database");
      const json = await res.json();
      setItems(json.items || []);
    } catch (err: any) {
      setError(err?.message || "Failed to load recent work");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    document.title = "Recent Work | Listing Studio";
    fetchRecentWork();
  }, []);

  return (
    <div className="space-y-6 max-w-5xl mx-auto p-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground tracking-tight">Recent Work</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Real activity ledger across listings, scale runs, and products ordered by last updated.
          </p>
        </div>

        <Button variant="secondary" size="sm" onClick={fetchRecentWork} disabled={loading}>
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </Button>
      </div>

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="bg-card rounded-2xl p-5 border border-border animate-pulse space-y-2">
              <div className="h-4 bg-muted rounded w-1/3" />
              <div className="h-3 bg-muted rounded w-1/4" />
            </div>
          ))}
        </div>
      ) : error ? (
        <div className="p-6 rounded-2xl border border-destructive/20 bg-destructive-light/40 text-center">
          <p className="text-xs font-semibold text-destructive">{error}</p>
          <Button variant="secondary" size="sm" onClick={fetchRecentWork} className="mt-3">
            Try again
          </Button>
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={FolderOpen}
          title="No recent work yet"
          description="Create a listing, start a scale run, or import a product to begin tracking activity here."
          actionText="Create Listing"
          actionHref="/studio/create"
        />
      ) : (
        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={`${item.type}-${item.id}`}
              className="bg-card rounded-2xl p-5 border border-border shadow-xs hover:shadow-md hover:border-primary/40 transition-all flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-4">
                <div className="w-10 h-10 rounded-xl bg-primary-light text-primary border border-primary/20 flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h2 className="text-sm font-bold text-foreground">{item.title}</h2>
                    {item.isDemo && (
                      <Badge variant="warning" size="sm">
                        Demo data
                      </Badge>
                    )}
                    {item.status && (
                      <Badge variant={item.status === "ready" || item.status === "completed" ? "success" : "neutral"} size="sm">
                        {item.status}
                      </Badge>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs text-muted-foreground">
                    <span className="font-semibold text-foreground">{item.platform}</span>
                    <span>•</span>
                    <span>Marketplace: {item.marketplace}</span>
                    {item.asin && (
                      <>
                        <span>•</span>
                        <span className="font-mono">ASIN: {item.asin}</span>
                      </>
                    )}
                    <span>•</span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {item.timeAgo}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                <Link href={item.href}>
                  <Button variant="secondary" size="sm">
                    <span>Open</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Button>
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
