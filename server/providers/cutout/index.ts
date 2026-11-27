import { CutoutProvider } from "./types";
import { LocalJsCutoutProvider } from "./local-js";

export * from "./types";
export * from "./local-js";

const providers: Record<string, CutoutProvider> = {
  local_js: new LocalJsCutoutProvider(),
};

export function getCutoutProvider(name?: string): CutoutProvider {
  const providerName = name || process.env.CUTOUT_PROVIDER || "local_js";
  const provider = providers[providerName] || providers.local_js;
  return provider;
}
