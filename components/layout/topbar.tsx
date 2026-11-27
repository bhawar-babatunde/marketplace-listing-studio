"use client";

import React, { useState, useEffect } from "react";
import { PanelLeft, UserPlus, CheckCircle2, X, Sun, Moon, Sparkles, Leaf, FlaskConical } from "lucide-react";
import { useAppShell } from "./app-shell-context";
import { useTheme } from "./theme-provider";
import { ThemeId } from "@/lib/theme";
import { cn } from "@/lib/utils";
import Link from "next/link";

export function TopBar() {
  const { toggleSidebar, sidebarCollapsed } = useAppShell();
  const { theme, setTheme, themes } = useTheme();
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showChecklistModal, setShowChecklistModal] = useState(false);
  const [hasDemoData, setHasDemoData] = useState(false);

  useEffect(() => {
    let isMounted = true;
    const checkDemoData = async () => {
      try {
        const res = await fetch("/api/demo-data");
        if (res.ok) {
          const json = await res.json();
          if (isMounted) setHasDemoData(Boolean(json.hasDemoData));
        }
      } catch {
        // silent
      }
    };

    checkDemoData();
    const interval = setInterval(checkDemoData, 10000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  const checklistItems = [
    { title: "Configure Gemini API Key in Settings", done: false, desc: "Add your Google AI Studio key or verify model fallback chain" },
    { title: "Review Default Brand Profile", done: false, desc: "Set brand colors, logo, and messaging guardrails" },
    { title: "Create Your First Amazon Listing", done: false, desc: "Add product photos, details and generate 7 AIDA visual slots" },
  ];

  const cycleTheme = () => {
    if (theme === "light") setTheme("seller-green");
    else if (theme === "seller-green") setTheme("night");
    else setTheme("light");
  };

  const getThemeIcon = (t: ThemeId) => {
    if (t === "night") return <Moon className="w-3.5 h-3.5 text-primary" />;
    if (t === "seller-green") return <Leaf className="w-3.5 h-3.5 text-primary" />;
    return <Sun className="w-3.5 h-3.5 text-primary" />;
  };

  const currentThemeObj = themes.find((th) => th.id === theme) || themes[0];

  return (
    <>
      <header className="h-16 border-b border-border bg-surface/80 backdrop-blur-md px-6 flex items-center justify-between sticky top-0 z-20 transition-colors duration-200">
        {/* Left: Sidebar Collapse Toggle & Title */}
        <div className="flex items-center gap-3">
          <button
            onClick={toggleSidebar}
            className="w-9 h-9 flex items-center justify-center rounded-full hover:bg-surface-hover text-muted-foreground hover:text-foreground transition-colors"
            title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            <PanelLeft className="w-4 h-4" />
          </button>
          {sidebarCollapsed && (
            <span className="font-semibold text-foreground text-sm">Listing Studio</span>
          )}

          {/* Visible Demo Data Badge */}
          {hasDemoData && (
            <Link
              href="/settings"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30 hover:bg-amber-500/20 transition-colors shadow-2xs"
              title="Demo data is currently loaded in the database. Click to view or clear in Settings."
            >
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
              <FlaskConical className="w-3.5 h-3.5" />
              <span>Demo data loaded</span>
            </Link>
          )}
        </div>

        {/* Right: Actions (Theme Toggle, Invite & Get Started) */}
        <div className="flex items-center gap-2.5">
          {/* Quick Theme Switcher Pill */}
          <button
            onClick={cycleTheme}
            className="flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold text-foreground bg-surface hover:bg-surface-hover border border-border transition-all shadow-xs"
            title={`Current theme: ${currentThemeObj.name}. Click to switch theme.`}
          >
            {getThemeIcon(theme)}
            <span className="hidden sm:inline">{currentThemeObj.name}</span>
          </button>

          {/* Invite Button (Pill shaped) */}
          <button
            onClick={() => setShowInviteModal(true)}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium text-foreground bg-surface hover:bg-surface-hover border border-border transition-all shadow-2xs"
          >
            <UserPlus className="w-3.5 h-3.5 text-muted-foreground" />
            <span>Invite</span>
          </button>

          {/* Get Started Button (Pill shaped, primary accent) */}
          <button
            onClick={() => setShowChecklistModal(true)}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-semibold text-primary-foreground bg-primary hover:bg-primary-hover transition-all shadow-xs"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Get Started</span>
          </button>
        </div>
      </header>

      {/* Invite Modal */}
      {showInviteModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card rounded-3xl p-6 max-w-md w-full shadow-2xl border border-card-border animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <h3 className="text-base font-semibold text-card-foreground flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-primary" />
                Local Collaborator Invite
              </h3>
              <button
                onClick={() => setShowInviteModal(false)}
                className="w-7 h-7 rounded-full hover:bg-surface-hover flex items-center justify-center text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-muted-foreground mt-3">
              Listing Studio runs exclusively on your local machine. Share your local network URL or export bundles directly:
            </p>

            <div className="mt-4 p-3 rounded-2xl bg-surface border border-border flex items-center justify-between">
              <span className="text-xs font-mono text-foreground truncate">
                http://localhost:3000
              </span>
              <button
                onClick={() => {
                  navigator.clipboard.writeText("http://localhost:3000");
                  alert("Copied local studio URL to clipboard!");
                }}
                className="text-xs font-semibold text-primary hover:underline ml-2 shrink-0"
              >
                Copy URL
              </button>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                onClick={() => setShowInviteModal(false)}
                className="px-4 py-2 rounded-full bg-primary text-white text-xs font-semibold hover:bg-primary-hover transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Checklist / Get Started Modal */}
      {showChecklistModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-card rounded-3xl p-6 max-w-lg w-full shadow-2xl border border-card-border animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <h3 className="text-base font-semibold text-card-foreground flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-primary" />
                Studio Quickstart Checklist
              </h3>
              <button
                onClick={() => setShowChecklistModal(false)}
                className="w-7 h-7 rounded-full hover:bg-surface-hover flex items-center justify-center text-muted-foreground hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {checklistItems.map((item, i) => (
                <div
                  key={i}
                  className="p-3.5 rounded-2xl border border-border bg-surface hover:bg-surface-hover transition-colors flex items-start gap-3"
                >
                  <div className="w-5 h-5 rounded-full border border-border flex items-center justify-center text-muted-foreground shrink-0 mt-0.5">
                    <span className="text-[10px] font-bold">{i + 1}</span>
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-foreground">{item.title}</h4>
                    <p className="text-[11px] text-muted-foreground mt-0.5 leading-normal">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 pt-3 border-t border-border flex justify-end">
              <button
                onClick={() => setShowChecklistModal(false)}
                className="px-5 py-2 rounded-full bg-primary text-white text-xs font-semibold hover:bg-primary-hover transition-colors shadow-xs"
              >
                Let&apos;s Build
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
