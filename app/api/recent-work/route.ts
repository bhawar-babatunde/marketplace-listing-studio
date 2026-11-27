import { NextResponse } from "next/server";
import { db } from "@/server/db";
import { listings, products, runs } from "@/server/db/schema";
import { desc, eq } from "drizzle-orm";

export interface RecentWorkItem {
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

function getRelativeTime(dateString?: string | null): string {
  if (!dateString) return "Recently";
  const date = new Date(dateString);
  const now = new Date();
  const diffSec = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (isNaN(diffSec) || diffSec <= 30) return "Just now";
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays === 1) return "Yesterday";
  if (diffDays < 7) return `${diffDays}d ago`;
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

export async function GET() {
  try {
    const rawItems: Array<{
      id: string;
      title: string;
      marketplace: string;
      platform: string;
      type: "listing" | "run" | "product";
      status?: string;
      asin?: string;
      updatedAt: string;
      href: string;
      isDemo: boolean;
    }> = [];

    // 1. Query most recently updated listings (join with products)
    const recentListings = await db
      .select({
        listingId: listings.id,
        listingStatus: listings.status,
        listingMarketplace: listings.marketplace,
        listingPlatform: listings.platform,
        listingUpdatedAt: listings.updatedAt,
        listingCreatedAt: listings.createdAt,
        productTitle: products.title,
        productAsin: products.asin,
      })
      .from(listings)
      .leftJoin(products, eq(listings.productId, products.id))
      .orderBy(desc(listings.updatedAt))
      .limit(10);

    for (const l of recentListings) {
      const isDemo =
        l.listingId.includes("demo") ||
        (l.productTitle || "").includes("[Demo Data]") ||
        (l.productAsin || "").includes("DEMO");
      const timestamp = l.listingUpdatedAt || l.listingCreatedAt || new Date().toISOString();
      rawItems.push({
        id: l.listingId,
        title: l.productTitle || "Draft Listing",
        marketplace: l.listingMarketplace || "US",
        platform: l.listingPlatform === "amazon" ? "Amazon" : (l.listingPlatform || "Amazon"),
        type: "listing",
        status: l.listingStatus,
        asin: l.productAsin || undefined,
        updatedAt: timestamp,
        href: `/listings/${l.listingId}`,
        isDemo,
      });
    }

    // 2. Query most recently updated scale runs
    const recentRuns = await db
      .select({
        runId: runs.id,
        tool: runs.tool,
        status: runs.status,
        masterListingId: runs.masterListingId,
        finishedAt: runs.finishedAt,
        createdAt: runs.createdAt,
      })
      .from(runs)
      .orderBy(desc(runs.createdAt))
      .limit(10);

    for (const r of recentRuns) {
      const isDemo = r.runId.includes("demo");
      const timestamp = r.finishedAt || r.createdAt || new Date().toISOString();
      const toolLabel =
        r.tool === "variant"
          ? "Variant Generator"
          : r.tool === "translate"
          ? "Localization"
          : r.tool === "different_product"
          ? "Cross-Product"
          : r.tool === "steal_the_look"
          ? "Competitive Remixer"
          : r.tool || "Scale";

      rawItems.push({
        id: r.runId,
        title: `Scale: ${toolLabel}`,
        marketplace: "US",
        platform: `Scale ${r.tool}`,
        type: "run",
        status: r.status,
        updatedAt: timestamp,
        href: `/studio/scale?runId=${r.runId}`,
        isDemo,
      });
    }

    // 3. Query most recently updated products
    const recentProducts = await db
      .select({
        productId: products.id,
        title: products.title,
        asin: products.asin,
        marketplace: products.marketplace,
        updatedAt: products.updatedAt,
        createdAt: products.createdAt,
      })
      .from(products)
      .orderBy(desc(products.updatedAt))
      .limit(10);

    for (const p of recentProducts) {
      const isDemo =
        p.productId.includes("demo") ||
        (p.title || "").includes("[Demo Data]") ||
        (p.asin || "").includes("DEMO");
      const timestamp = p.updatedAt || p.createdAt || new Date().toISOString();
      rawItems.push({
        id: p.productId,
        title: p.title,
        marketplace: p.marketplace || "US",
        platform: "Amazon",
        type: "product",
        asin: p.asin || undefined,
        updatedAt: timestamp,
        href: `/catalog/products/${p.productId}`,
        isDemo,
      });
    }

    // Deduplicate items that appear as both listing and product (prefer listing view)
    const seenHrefs = new Set<string>();
    const uniqueItems: typeof rawItems = [];

    // Sort by timestamp descending
    rawItems.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

    for (const item of rawItems) {
      if (!seenHrefs.has(item.href)) {
        seenHrefs.add(item.href);
        uniqueItems.push(item);
      }
    }

    // Top 10 items
    const top10: RecentWorkItem[] = uniqueItems.slice(0, 10).map((item) => ({
      ...item,
      timeAgo: getRelativeTime(item.updatedAt),
    }));

    return NextResponse.json({
      items: top10,
      totalCount: top10.length,
    });
  } catch (error: any) {
    console.error("Failed to query recent work:", error);
    return NextResponse.json(
      { error: "Failed to load recent work: " + (error?.message || "Unknown error"), items: [] },
      { status: 500 }
    );
  }
}
