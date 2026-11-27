"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { Type, Box, Palette, Award, ArrowRight } from "lucide-react";

interface LabTool {
  title: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
  href: string;
  active: boolean;
}

const labTools: LabTool[] = [
  {
    title: "Title & Bullets",
    desc: "Generate Amazon-compliant titles, 5 benefit-led bullets, and backend keywords.",
    icon: Type,
    href: "/studio/utility-labs/title-bullets",
    active: true,
  },
  {
    title: "Packaging Idea Generator",
    desc: "Produce 15 packaging visual concepts derived directly from product photos.",
    icon: Box,
    href: "/studio/utility-labs/packaging",
    active: true,
  },
  {
    title: "Projects",
    desc: "Create blank-canvas e-commerce design projects using the Konva layers editor.",
    icon: Palette,
    href: "/studio/utility-labs/projects",
    active: true,
  },
  {
    title: "Listing Grader",
    desc: "Conversion-focused audit scoring main image, supporting sequence, and copy.",
    icon: Award,
    href: "/studio/utility-labs/grader",
    active: true,
  },
];

export default function UtilityLabsPage() {
  useEffect(() => {
    document.title = "Utility Labs | Listing Studio";
  }, []);

  // Filter out any locked/inactive cards - only active cards are shown
  const activeTools = labTools.filter((t) => t.active);

  return (
    <div className="space-y-6 max-w-5xl mx-auto p-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground tracking-tight">Utility Labs</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Specialized utilities, standalone copy generators, and blank-canvas design experiments.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-6">
        {activeTools.map((tool) => {
          const Icon = tool.icon;
          return (
            <Link key={tool.title} href={tool.href} className="block group">
              <div className="bg-card rounded-2xl p-6 border border-border shadow-xs hover:shadow-md hover:border-primary/40 transition-all flex flex-col justify-between h-full">
                <div>
                  {/* Monochrome icon in a soft accent-tinted square */}
                  <div className="w-10 h-10 rounded-xl bg-primary-light text-primary flex items-center justify-center border border-primary/20 mb-4 shrink-0 transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="text-base font-bold text-foreground group-hover:text-primary transition-colors">
                    {tool.title}
                  </h3>
                  <p className="text-sm text-muted-foreground mt-2 truncate leading-normal" title={tool.desc}>
                    {tool.desc}
                  </p>
                </div>

                <div className="mt-6 pt-4 border-t border-border flex items-center gap-1.5 text-xs font-semibold text-primary">
                  <span>Launch tool</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
