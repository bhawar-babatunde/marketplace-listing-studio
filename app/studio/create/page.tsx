"use client";

import React from "react";
import Link from "next/link";
import {
  Layers,
  Megaphone,
  FileSpreadsheet,
  Video,
  Lightbulb,
  Sparkles,
  ArrowRight,
} from "lucide-react";

export default function CreateHubPage() {
  return (
    <div className="min-h-screen bg-background p-8">
      <div className="mx-auto max-w-4xl py-6">
        {/* Title */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary mb-3">
            <Sparkles className="h-3.5 w-3.5" />
            Generation Hub
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
            What should we work on?
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Select a project type to generate high-converting creative assets.
          </p>
        </div>

        {/* 4 Cards Grid */}
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          {/* 1. Listings */}
          <Link
            href="/studio/create/listings"
            className="group relative flex flex-col justify-between rounded-2xl border border-border bg-card p-7 shadow-xs transition-all hover:border-primary/40 hover:shadow-md"
          >
            <div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-xs">
                <Layers className="h-6 w-6" />
              </div>
              <h2 className="mt-5 text-xl font-bold text-foreground group-hover:text-primary transition-colors">
                Listings
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Amazon, Shopify, TikTok Shop, Walmart
              </p>
            </div>
            <div className="mt-6 flex items-center gap-1 text-xs font-semibold text-primary">
              <span>Get started</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
            </div>
          </Link>

          {/* 2. Amazon Ads (Coming soon) */}
          <div className="relative flex flex-col justify-between rounded-2xl border border-border bg-card/60 p-7 shadow-xs opacity-75">
            <div>
              <div className="flex items-center justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground shadow-xs border border-border">
                  <Megaphone className="h-6 w-6" />
                </div>
                <span className="rounded-full bg-muted border border-border px-2.5 py-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                  Coming soon
                </span>
              </div>
              <h2 className="mt-5 text-xl font-bold text-foreground">
                Amazon Ads
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Product, Brand and Display
              </p>
            </div>
            <div className="mt-6 text-xs font-medium text-muted-foreground/60">
              Sponsored visual ad generator
            </div>
          </div>

          {/* 3. A+ Content */}
          <Link
            href="/studio/create/listings?platform=amazon&type=aplus"
            className="group relative flex flex-col justify-between rounded-2xl border border-border bg-card p-7 shadow-xs transition-all hover:border-primary/40 hover:shadow-md"
          >
            <div>
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-accent text-accent-foreground shadow-xs border border-border">
                <FileSpreadsheet className="h-6 w-6" />
              </div>
              <h2 className="mt-5 text-xl font-bold text-foreground group-hover:text-primary transition-colors">
                A+ Content
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Premium Desktop and Mobile, Basic
              </p>
            </div>
            <div className="mt-6 flex items-center gap-1 text-xs font-semibold text-primary">
              <span>Build A+ modules</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
            </div>
          </Link>

          {/* 4. Videos (Coming soon) */}
          <div className="relative flex flex-col justify-between rounded-2xl border border-border bg-card/60 p-7 shadow-xs opacity-75">
            <div>
              <div className="flex items-center justify-between">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-muted text-muted-foreground shadow-xs border border-border">
                  <Video className="h-6 w-6" />
                </div>
                <span className="rounded-full bg-muted border border-border px-2.5 py-1 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase">
                  Coming soon
                </span>
              </div>
              <h2 className="mt-5 text-xl font-bold text-foreground">
                Videos
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                UGC, 360, Sponsored, Reels and Listing
              </p>
            </div>
            <div className="mt-6 text-xs font-medium text-muted-foreground/60">
              Short-form video storyboards
            </div>
          </div>
        </div>

        {/* "or" Divider Line */}
        <div className="relative my-10">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-border" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-background px-4 font-semibold text-muted-foreground">or</span>
          </div>
        </div>

        {/* Deep Strategy Card */}
        <Link
          href="/studio/deep-strategy"
          className="group block rounded-2xl border border-border bg-card p-7 shadow-xs transition-all hover:border-primary/40 hover:shadow-md"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary/15 text-primary shadow-xs">
                <Lightbulb className="h-6 w-6" />
              </div>
              <div>
                <h2 className="text-xl font-bold text-foreground group-hover:text-primary transition-colors">
                  Deep Strategy
                </h2>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Customer insights and competitor gaps
                </p>
                <p className="mt-2 text-xs text-muted-foreground max-w-xl">
                  Mine customer reviews for pains, desires, objections, return triggers, and assemble an AIDA-driven strategic plan.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-1.5 self-end sm:self-center text-xs font-semibold text-primary">
              <span>Run Deep Strategy</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </div>
          </div>
        </Link>
      </div>
    </div>
  );
}
