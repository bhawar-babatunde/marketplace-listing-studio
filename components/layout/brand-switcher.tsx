"use client";

import React, { useState, useRef, useEffect } from "react";
import { ChevronDown, Search, Check, Plus, Award } from "lucide-react";
import { useAppShell } from "./app-shell-context";
import Link from "next/link";

export function BrandSwitcher() {
  const { brands, activeBrandId, activeBrand, setActiveBrandId, createBrandQuick, setIsSearchOpen } =
    useAppShell();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleAddBrand = async () => {
    const name = prompt("Enter new brand name:");
    if (name && name.trim()) {
      await createBrandQuick(name.trim());
      setIsOpen(false);
    }
  };

  const activeBrandObj = brands.find((b) => b.id === activeBrandId);

  return (
    <div className="flex items-center justify-between gap-1 p-2 border-b border-sidebar-border" ref={dropdownRef}>
      {/* Brand Switcher Pill Dropdown */}
      <div className="relative flex-1">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="w-full flex items-center justify-between gap-2 px-3 py-2 text-sm font-semibold text-foreground bg-surface hover:bg-surface-hover border border-border rounded-full transition-all shadow-xs"
          title="Select active brand"
        >
          <div className="flex items-center gap-2 truncate">
            {activeBrandObj?.logoPath ? (
              <img
                src={activeBrandObj.logoPath}
                alt={activeBrand}
                className="w-5 h-5 rounded-full object-cover shrink-0"
              />
            ) : (
              <span className="w-5 h-5 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-bold shrink-0">
                {(activeBrand || "B").charAt(0).toUpperCase()}
              </span>
            )}
            <span className="truncate">{activeBrand || "Select Brand"}</span>
          </div>
          <ChevronDown className="w-4 h-4 text-muted-foreground shrink-0" />
        </button>

        {isOpen && (
          <div className="absolute top-full left-0 mt-1.5 w-60 bg-card border border-border rounded-2xl shadow-xl z-50 py-1.5 overflow-hidden animate-in fade-in-50 zoom-in-95 duration-100">
            <div className="flex items-center justify-between px-3 py-1.5 text-[11px] font-semibold text-muted-foreground uppercase tracking-wider">
              <span>Brands ({brands.length})</span>
              <Link
                href="/catalog/brand-profile"
                onClick={() => setIsOpen(false)}
                className="text-[10px] text-primary hover:underline font-medium"
              >
                Manage Profile
              </Link>
            </div>

            <div className="max-h-60 overflow-y-auto py-1">
              {brands.map((b) => (
                <button
                  key={b.id}
                  onClick={() => {
                    setActiveBrandId(b.id);
                    setIsOpen(false);
                  }}
                  className="w-full flex items-center justify-between px-3 py-2 text-sm text-foreground hover:bg-surface-hover text-left transition-colors"
                >
                  <div className="flex items-center gap-2.5 truncate">
                    {b.logoPath ? (
                      <img src={b.logoPath} alt={b.name} className="w-5 h-5 rounded-full object-cover shrink-0" />
                    ) : (
                      <span className="w-5 h-5 rounded-full bg-surface-muted text-muted-foreground flex items-center justify-center text-[10px] font-medium shrink-0">
                        {b.name.charAt(0).toUpperCase()}
                      </span>
                    )}
                    <span className="truncate">{b.name}</span>
                  </div>
                  {activeBrandId === b.id && <Check className="w-4 h-4 text-primary shrink-0" />}
                </button>
              ))}
            </div>

            <div className="border-t border-border mt-1 pt-1">
              <button
                onClick={handleAddBrand}
                className="w-full flex items-center gap-2 px-3 py-2 text-xs text-primary hover:bg-primary/5 text-left font-semibold transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Create new brand</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Search Icon button */}
      <button
        onClick={() => setIsSearchOpen(true)}
        className="w-9 h-9 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-surface-hover rounded-full transition-colors shrink-0"
        title="Search listings and products (Cmd+K)"
      >
        <Search className="w-4 h-4" />
      </button>
    </div>
  );
}
