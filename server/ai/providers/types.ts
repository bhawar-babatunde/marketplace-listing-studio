export type ImageProviderName = "manual" | "cloudflare" | "gemini_api";

export interface ImageInput {
  buffer?: Buffer;
  base64?: string;
  mimeType: string;
  url?: string;
  path?: string;
}

export interface GenerateImageOptions {
  prompt: string;
  referenceImages?: ImageInput[];
  aspectRatio?: "1:1" | "3:4" | "4:3" | "16:9" | "9:16";
  numberOfImages?: number;
  model?: string;
  timeoutMs?: number;
  runId?: string;
  jobId?: string;
}

export interface ImageProviderResult {
  images: Buffer[];
  cost: number;
  source: ImageProviderName;
  modelUsed?: string;
  warning?: string;
  notice?: string;
}

export interface ImageProvider {
  name: ImageProviderName;
  displayName: string;
  description: string;
  isManual: boolean;
  warning?: string;
  generate(options: GenerateImageOptions): Promise<ImageProviderResult>;
}
