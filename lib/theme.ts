export type ThemeId = "light" | "seller-green" | "night";

export interface ThemeConfig {
  id: ThemeId;
  name: string;
  tagline: string;
  desc: string;
  preview: {
    bg: string;
    card: string;
    primary: string;
    text: string;
    border: string;
    accent: string;
  };
}

export const THEMES: ThemeConfig[] = [
  {
    id: "light",
    name: "Light",
    tagline: "Apple-inspired",
    desc: "Clean, high-contrast system canvas with refined typography, subtle borders, and warm terracotta accents.",
    preview: {
      bg: "#F8F9FA",
      card: "#FFFFFF",
      primary: "#D65A31",
      text: "#111827",
      border: "#E5E7EB",
      accent: "#FDF1EC",
    },
  },
  {
    id: "seller-green",
    name: "Seller Green",
    tagline: "Shopify Polaris-inspired",
    desc: "Merchant-focused design with calming sage surfaces, deep emerald primary tones, and Polaris form standards.",
    preview: {
      bg: "#F1F5F3",
      card: "#FFFFFF",
      primary: "#0F766E",
      text: "#0C1E15",
      border: "#D7E3DC",
      accent: "#E6F4F1",
    },
  },
  {
    id: "night",
    name: "Night",
    tagline: "Linear-inspired",
    desc: "Deep obsidian studio with calibrated low-glare dark surfaces, luminous tangerine accents, and crisp borders.",
    preview: {
      bg: "#0B0D13",
      card: "#151821",
      primary: "#E06A3B",
      text: "#F3F4F6",
      border: "#232836",
      accent: "#2A1913",
    },
  },
];

export const THEME_STORAGE_KEY = "listing_studio_theme";

export function getSavedTheme(): ThemeId {
  if (typeof window === "undefined") return "light";
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY) as ThemeId | null;
    if (saved && ["light", "seller-green", "night"].includes(saved)) {
      return saved;
    }
  } catch {}
  return "light";
}

export function applyTheme(theme: ThemeId): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.setAttribute("data-theme", theme);

  if (theme === "night") {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }

  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {}
}
