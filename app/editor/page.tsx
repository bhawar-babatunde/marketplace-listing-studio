"use client";

import React, { Suspense } from "react";
import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";

const EditorView = dynamic(
  () => import("@/components/editor/editor-view").then((m) => m.EditorView),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-screen items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-xs font-semibold text-muted-foreground">Loading Studio Editor...</p>
        </div>
      </div>
    ),
  }
);



function EditorContent({
  searchParams,
}: {
  searchParams: { assetId?: string; listingId?: string };
}) {
  return (
    <EditorView
      initialAssetId={searchParams.assetId}
      initialListingId={searchParams.listingId}
    />
  );
}

export default function EditorPage({
  searchParams,
}: {
  searchParams: { assetId?: string; listingId?: string };
}) {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen items-center justify-center bg-background">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-xs font-semibold text-muted-foreground">Loading Studio Editor...</p>
          </div>
        </div>
      }
    >
      <EditorContent searchParams={searchParams} />
    </Suspense>
  );
}
