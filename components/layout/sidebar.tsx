"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Sparkles,
  SlidersHorizontal,
  BookOpen,
  FlaskConical,
  Award,
  Package,
  ChevronDown,
  ChevronRight,
  Clock,
  Settings,
  User,
  Layers,
  DollarSign,
} from "lucide-react";
import { BrandSwitcher } from "./brand-switcher";
import { useAppShell } from "./app-shell-context";
import { cn } from "@/lib/utils";

interface NavItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const studioItems: NavItem[] = [
  {
    title: "Create",
    href: "/studio/create",
    icon: Sparkles,
  },
  {
    title: "Editor",
    href: "/editor",
    icon: Layers,
  },
  {
    title: "Scale",
    href: "/studio/scale",
    icon: SlidersHorizontal,
  },
  {
    title: "Playbooks",
    href: "/studio/playbooks",
    icon: BookOpen,
  },
  {
    title: "Utility Labs",
    href: "/studio/utility-labs",
    icon: FlaskConical,
  },
  {
    title: "Cost & Usage",
    href: "/studio/costs",
    icon: DollarSign,
  },
];

const catalogItems: NavItem[] = [
  {
    title: "Brand Profile",
    href: "/catalog/brand-profile",
    icon: Award,
  },
  {
    title: "Products",
    href: "/catalog/products",
    icon: Package,
  },
];

interface RecentItem {
  id: string;
  title: string;
  marketplace: string;
  platform: string;
  timeAgo: string;
  href: string;
  isDemo: boolean;
}

export function Sidebar() {
  const pathname = usePathname();
  const { sidebarCollapsed } = useAppShell();
  const [recentWorkOpen, setRecentWorkOpen] = useState(true);
  const [recentWork, setRecentWork] = useState<RecentItem[]>([]);
  const [loadingRecent, setLoadingRecent] = useState(true);

  useEffect(() => {
    let isMounted = true;
    const fetchRecentWork = async () => {
      try {
        const res = await fetch("/api/recent-work");
        if (res.ok) {
          const json = await res.json();
          if (isMounted && Array.isArray(json.items)) {
            setRecentWork(json.items);
          }
        }
      } catch (err) {
        console.error("Failed to fetch recent work:", err);
      } finally {
        if (isMounted) setLoadingRecent(false);
      }
    };

    fetchRecentWork();
    return () => {
      isMounted = false;
    };
  }, [pathname]);

  if (sidebarCollapsed) {
    return null;
  }

  return (
    <aside className="w-64 bg-sidebar border-r border-sidebar-border flex flex-col shrink-0 select-none h-screen sticky top-0 transition-all duration-200 z-30">
      {/* Brand Switcher and Search */}
      <BrandSwitcher />

      {/* Navigation Sections */}
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {/* STUDIO Section */}
        <div>
          <div className="px-3 pb-2 text-[11px] font-bold text-sidebar-muted uppercase tracking-wider">
            Studio
          </div>
          <nav className="space-y-1">
            {studioItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors group",
                    isActive
                      ? "bg-sidebar-active text-sidebar-active-fg font-semibold shadow-xs"
                      : "text-sidebar-foreground hover:bg-sidebar-hover hover:text-foreground"
                  )}
                >
                  <Icon
                    className={cn(
                      "w-5 h-5 shrink-0 transition-colors",
                      isActive
                        ? "text-sidebar-active-fg"
                        : "text-sidebar-muted group-hover:text-sidebar-fg"
                    )}
                  />
                  <span className="truncate">{item.title}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* CATALOG Section */}
        <div>
          <div className="px-3 pb-2 text-[11px] font-bold text-sidebar-muted uppercase tracking-wider">
            Catalog
          </div>
          <nav className="space-y-1">
            {catalogItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors group",
                    isActive
                      ? "bg-sidebar-active text-sidebar-active-fg font-semibold shadow-xs"
                      : "text-sidebar-foreground hover:bg-sidebar-hover hover:text-foreground"
                  )}
                >
                  <Icon
                    className={cn(
                      "w-5 h-5 shrink-0 transition-colors",
                      isActive
                        ? "text-sidebar-active-fg"
                        : "text-sidebar-muted group-hover:text-sidebar-fg"
                    )}
                  />
                  <span className="truncate">{item.title}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Recent Work Collapsible Section */}
        <div className="pt-2 border-t border-border-subtle">
          <div className="flex items-center justify-between px-3 pb-2">
            <button
              onClick={() => setRecentWorkOpen(!recentWorkOpen)}
              className="flex items-center gap-1.5 text-[11px] font-bold text-sidebar-muted uppercase tracking-wider hover:text-foreground transition-colors"
            >
              {recentWorkOpen ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5" />
              )}
              <span>Recent Work</span>
            </button>
            <Link
              href="/recent-work"
              className="text-xs text-primary font-medium hover:underline"
            >
              View all
            </Link>
          </div>

          {recentWorkOpen && (
            <div className="space-y-1 mt-1">
              {loadingRecent ? (
                <div className="px-3 py-2 text-xs text-muted-foreground animate-pulse">
                  Loading activity...
                </div>
              ) : recentWork.length === 0 ? (
                <div className="px-3 py-2 text-xs text-muted-foreground italic">
                  No recent work yet
                </div>
              ) : (
                recentWork.slice(0, 5).map((rw) => (
                  <Link
                    key={`${rw.href}-${rw.id}`}
                    href={rw.href}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs text-sidebar-foreground hover:bg-sidebar-hover transition-colors group"
                  >
                    <Clock className="w-4 h-4 text-sidebar-muted group-hover:text-primary shrink-0 transition-colors" />
                    <div className="truncate flex-1">
                      <div className="flex items-center gap-1.5 truncate">
                        <p className="truncate font-medium">{rw.title}</p>
                        {rw.isDemo && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shrink-0">
                            Demo data
                          </span>
                        )}
                      </div>
                      <span className="text-[10px] text-muted-foreground">
                        {rw.timeAgo} • {rw.platform}
                      </span>
                    </div>
                  </Link>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* Bottom of Sidebar: Operator Card */}
      <div className="p-3 border-t border-sidebar-border bg-surface-muted/50">
        <Link
          href="/settings"
          className="flex items-center justify-between gap-2 p-2 rounded-xl bg-surface hover:bg-surface-hover border border-border shadow-xs transition-all group"
          title="Open Settings & Theme Configuration"
        >
          <div className="flex items-center gap-2.5 truncate">
            <div className="w-8 h-8 rounded-lg bg-primary-light text-primary border border-primary/20 flex items-center justify-center shrink-0 shadow-xs transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
              <User className="w-4 h-4" />
            </div>
            <div className="truncate">
              <div className="text-xs font-semibold text-foreground group-hover:text-primary transition-colors truncate">
                Operator
              </div>
              <div className="flex items-center gap-1.5">
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-success"></span>
                <span className="text-[10px] font-medium text-muted-foreground uppercase tracking-wider">
                  Local Studio
                </span>
              </div>
            </div>
          </div>
          <div className="w-7 h-7 flex items-center justify-center rounded-lg text-sidebar-muted group-hover:text-primary transition-colors shrink-0">
            <Settings className="w-4 h-4" />
          </div>
        </Link>
      </div>
    </aside>
  );
}
