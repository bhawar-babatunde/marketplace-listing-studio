"use client";

import React, { useEffect, useState } from "react";
import { Search, X, Layers, Package, SlidersHorizontal, Sparkles, FlaskConical } from "lucide-react";
import Link from "next/link";
import { useAppShell } from "./app-shell-context";

export function SearchModal() {
  const { isSearchOpen, setIsSearchOpen } = useAppShell();
  const [query, setQuery] = useState("");

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setIsSearchOpen(!isSearchOpen);
      }
      if (e.key === "Escape" && isSearchOpen) {
        setIsSearchOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSearchOpen, setIsSearchOpen]);

  if (!isSearchOpen) return null;

  const quickLinks = [
    { title: "Create a Listing", href: "/studio/create", icon: Sparkles, category: "Studio" },
    { title: "Scale Tools & Runs", href: "/studio/scale", icon: SlidersHorizontal, category: "Studio" },
    { title: "Utility Labs", href: "/studio/utility-labs", icon: FlaskConical, category: "Studio" },
    { title: "View Products", href: "/catalog/products", icon: Package, category: "Catalog" },
    { title: "Brand Profile", href: "/catalog/brand-profile", icon: Layers, category: "Catalog" },
  ];

  const filteredLinks = query
    ? quickLinks.filter((item) =>
        item.title.toLowerCase().includes(query.toLowerCase())
      )
    : quickLinks;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-start justify-center pt-24 p-4 animate-in fade-in-50 duration-150">
      <div className="bg-card rounded-3xl shadow-2xl w-full max-w-xl border border-card-border overflow-hidden">
        <div className="flex items-center gap-3 px-5 py-4 border-b border-border">
          <Search className="w-5 h-5 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search studio, products, brands, or tools..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="flex-1 bg-transparent text-foreground placeholder-muted-foreground focus:outline-none text-base"
            autoFocus
          />
          <button
            onClick={() => setIsSearchOpen(false)}
            className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-surface-hover text-muted-foreground hover:text-foreground transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-3 max-h-80 overflow-y-auto">
          <div className="px-3 py-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider">
            Quick Navigation
          </div>
          {filteredLinks.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted-foreground">
              No matching pages or products found for "{query}".
            </div>
          ) : (
            filteredLinks.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setIsSearchOpen(false)}
                  className="flex items-center justify-between px-3 py-2.5 rounded-2xl hover:bg-surface-hover text-foreground transition-colors group"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-sm font-medium">{item.title}</span>
                  </div>
                  <span className="text-xs text-muted-foreground font-medium px-2 py-0.5 rounded-full bg-surface-muted border border-border">
                    {item.category}
                  </span>
                </Link>
              );
            })
          )}
        </div>

        <div className="bg-surface-muted px-5 py-2.5 border-t border-border text-xs text-muted-foreground flex items-center justify-between">
          <span>Press ESC or click outside to close</span>
          <span className="font-mono">Listing Studio</span>
        </div>
      </div>
    </div>
  );
}
