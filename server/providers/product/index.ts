import { ProductProvider } from "./types";
import { PlaywrightScraperProvider } from "./scraper";
import { ManualProductProvider } from "./manual";

export * from "./types";
export * from "./scraper";
export * from "./manual";

const providers: Record<string, ProductProvider> = {
  scraper: new PlaywrightScraperProvider(),
  manual: new ManualProductProvider(),
};

/**
 * Returns the requested product provider.
 * Generic design allowing third-party API providers (e.g. Rainforest, Keepa, SP-API) in the future.
 */
export function getProductProvider(name: "scraper" | "manual" | string = "scraper"): ProductProvider {
  const provider = providers[name];
  if (!provider) {
    throw new Error(`Unknown product provider: ${name}. Available: ${Object.keys(providers).join(", ")}`);
  }
  return provider;
}

export function registerProductProvider(name: string, provider: ProductProvider) {
  providers[name] = provider;
}
