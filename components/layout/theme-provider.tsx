"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { ThemeId, THEMES, ThemeConfig, getSavedTheme, applyTheme } from "@/lib/theme";

interface ThemeContextType {
  theme: ThemeId;
  setTheme: (theme: ThemeId) => void;
  themes: ThemeConfig[];
}

const ThemeContext = createContext<ThemeContextType>({
  theme: "light",
  setTheme: () => {},
  themes: THEMES,
});

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeId>("light");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const saved = getSavedTheme();
    setThemeState(saved);
    applyTheme(saved);
    setMounted(true);
  }, []);

  const handleSetTheme = (newTheme: ThemeId) => {
    setThemeState(newTheme);
    applyTheme(newTheme);
  };

  return (
    <ThemeContext.Provider
      value={{
        theme: mounted ? theme : "light",
        setTheme: handleSetTheme,
        themes: THEMES,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
