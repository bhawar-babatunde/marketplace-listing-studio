import { ImageProvider, ImageProviderName } from "./types";
import { ManualImageProvider } from "./manual";
import { CloudflareImageProvider } from "./cloudflare";
import { GeminiApiImageProvider } from "./gemini";

export * from "./types";
export * from "./manual";
export * from "./cloudflare";
export * from "./gemini";

const providers: Record<ImageProviderName, ImageProvider> = {
  manual: new ManualImageProvider(),
  cloudflare: new CloudflareImageProvider(),
  gemini_api: new GeminiApiImageProvider(),
};

export function getImageProvider(name?: string): ImageProvider {
  const providerName = (name || process.env.IMAGE_PROVIDER || "manual") as ImageProviderName;
  const provider = providers[providerName];
  if (!provider) {
    console.warn(`[ImageProvider] Unknown provider '${providerName}', falling back to 'manual'`);
    return providers.manual;
  }
  return provider;
}

export function listImageProviders(): Array<{
  name: ImageProviderName;
  displayName: string;
  description: string;
  isManual: boolean;
  warning?: string;
}> {
  return Object.values(providers).map((p) => ({
    name: p.name,
    displayName: p.displayName,
    description: p.description,
    isManual: p.isManual,
    warning: p.warning,
  }));
}
