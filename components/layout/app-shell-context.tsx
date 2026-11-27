"use client";

import React, { createContext, useContext, useState, useEffect, useCallback } from "react";

export interface BrandSummary {
  id: string;
  name: string;
  logoPath?: string | null;
  colorsJson?: string | null;
}

interface AppShellContextType {
  sidebarCollapsed: boolean;
  setSidebarCollapsed: React.Dispatch<React.SetStateAction<boolean>>;
  toggleSidebar: () => void;
  brands: BrandSummary[];
  activeBrandId: string | null;
  activeBrand: string; // Brand name
  setActiveBrandId: (id: string) => void;
  setActiveBrand: (name: string) => void;
  refreshBrands: () => Promise<void>;
  createBrandQuick: (name: string) => Promise<BrandSummary | null>;
  isSearchOpen: boolean;
  setIsSearchOpen: (open: boolean) => void;
}

const AppShellContext = createContext<AppShellContextType | undefined>(undefined);

export function AppShellProvider({ children }: { children: React.ReactNode }) {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [brands, setBrands] = useState<BrandSummary[]>([]);
  const [activeBrandId, setActiveBrandIdState] = useState<string | null>(null);
  const [activeBrandName, setActiveBrandName] = useState<string>("Brand 1");
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  const refreshBrands = useCallback(async () => {
    try {
      const res = await fetch("/api/brands");
      if (res.ok) {
        const data: BrandSummary[] = await res.json();
        setBrands(data);

        if (data.length > 0) {
          // If no active brand yet or active brand no longer exists, select first
          setActiveBrandIdState((prev) => {
            const exists = data.some((b) => b.id === prev);
            const chosenId = exists && prev ? prev : data[0].id;
            const chosenBrand = data.find((b) => b.id === chosenId);
            if (chosenBrand) {
              setActiveBrandName(chosenBrand.name);
            }
            return chosenId;
          });
        } else {
          // No brands in database - do not auto-seed fixtures in live mode
          setBrands([]);
          setActiveBrandIdState("");
          setActiveBrandName("");
        }
      }
    } catch (err) {
      console.error("Failed to load brands:", err);
    }
  }, []);

  useEffect(() => {
    refreshBrands();
  }, [refreshBrands]);

  const setActiveBrandId = (id: string) => {
    setActiveBrandIdState(id);
    const found = brands.find((b) => b.id === id);
    if (found) {
      setActiveBrandName(found.name);
    }
  };

  const setActiveBrand = (name: string) => {
    setActiveBrandName(name);
    const found = brands.find((b) => b.name === name);
    if (found) {
      setActiveBrandIdState(found.id);
    }
  };

  const createBrandQuick = async (name: string): Promise<BrandSummary | null> => {
    try {
      const res = await fetch("/api/brands", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          colorsJson: JSON.stringify(["#D65A31", "#1F2937"]),
          fontsJson: JSON.stringify({ heading: "Inter", body: "Inter" }),
        }),
      });
      if (res.ok) {
        const newBrand = await res.json();
        await refreshBrands();
        setActiveBrandId(newBrand.id);
        return newBrand;
      }
    } catch (e) {
      console.error("Failed to create brand:", e);
    }
    return null;
  };

  const toggleSidebar = () => {
    setSidebarCollapsed((prev) => !prev);
  };

  return (
    <AppShellContext.Provider
      value={{
        sidebarCollapsed,
        setSidebarCollapsed,
        toggleSidebar,
        brands,
        activeBrandId,
        activeBrand: activeBrandName,
        setActiveBrandId,
        setActiveBrand,
        refreshBrands,
        createBrandQuick,
        isSearchOpen,
        setIsSearchOpen,
      }}
    >
      {children}
    </AppShellContext.Provider>
  );
}

export function useAppShell() {
  const context = useContext(AppShellContext);
  if (!context) {
    throw new Error("useAppShell must be used within an AppShellProvider");
  }
  return context;
}
