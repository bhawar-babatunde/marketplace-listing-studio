import { GoogleGenAI } from "@google/genai";
import sharp from "sharp";
import { z } from "zod";
import { logAiCall, checkRunBudget } from "../db/queries";
import { globalAiQueue } from "./queue";
import { getImageProvider, ImageProviderResult, ImageInput, GenerateImageOptions } from "./providers";
import {
  isModelSkipped,
  recordDisabledModel,
  explainErrorInPlainWords,
  getDisabledModels,
  clearDisabledModel,
  clearAllDisabledModels,
} from "./models-cache";

export {
  isModelSkipped,
  recordDisabledModel,
  explainErrorInPlainWords,
  getDisabledModels,
  clearDisabledModel,
  clearAllDisabledModels,
};

export interface TokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface GenerateTextOptions {
  prompt: string;
  systemInstruction?: string;
  model?: string;
  fallbackModel?: string;
  timeoutMs?: number;
  runId?: string;
  jobId?: string;
}

export interface GenerateJSONOptions<T> {
  prompt: string;
  schema: z.ZodType<T>;
  images?: ImageInput[];
  systemInstruction?: string;
  model?: string;
  fallbackModel?: string;
  timeoutMs?: number;
  runId?: string;
  jobId?: string;
}

export interface AnalyzeImagesOptions {
  prompt: string;
  images: ImageInput[];
  systemInstruction?: string;
  model?: string;
  fallbackModel?: string;
  timeoutMs?: number;
  runId?: string;
  jobId?: string;
}

// Model & pricing resolution
export function getApiVersion(): string {
  return process.env.GEMINI_API_VERSION || "v1beta";
}

export function getTextModel(): string {
  return process.env.GEMINI_TEXT_MODEL || "gemini-3.1-pro-preview";
}

export function getFallbackTextModel(): string {
  return process.env.GEMINI_TEXT_FALLBACK_MODEL || "gemini-2.5-flash";
}

export function getTextModelChain(primaryOverride?: string): string[] {
  const primary = (primaryOverride || getTextModel()).replace(/^models\//, "").trim();
  const chainEnv = process.env.GEMINI_TEXT_MODEL_CHAIN || "gemini-3.5-flash,gemini-3.8-flash,gemini-2.5-flash";
  const chainModels = chainEnv
    .split(",")
    .map((m) => m.trim().replace(/^models\//, ""))
    .filter(Boolean);

  const fallbackLegacy = getFallbackTextModel().trim().replace(/^models\//, "");
  if (fallbackLegacy && !chainModels.includes(fallbackLegacy) && fallbackLegacy !== primary) {
    chainModels.push(fallbackLegacy);
  }

  const result: string[] = [primary];
  for (const m of chainModels) {
    if (!result.includes(m)) {
      result.push(m);
    }
  }
  return result;
}

export function getImageModel(): string {
  return process.env.GEMINI_IMAGE_MODEL || "imagen-3.0-generate-002";
}

export function getImageProviderName(): string {
  return process.env.IMAGE_PROVIDER || "manual";
}

import { reloadEnv } from "../utils/env";

export function isMockAI(): boolean {
  if (!process.env.GEMINI_API_KEY) {
    reloadEnv();
  }
  return process.env.MOCK_AI === "true" || !process.env.GEMINI_API_KEY;
}

function calculateTextCost(model: string, promptTokens: number, completionTokens: number): number {
  const isFlash = model.toLowerCase().includes("flash");
  // Flash pricing ~$0.075/1M in, $0.30/1M out; Pro pricing ~$1.25/1M in, $5.00/1M out
  const inputRate = isFlash ? 0.075 : 1.25;
  const outputRate = isFlash ? 0.3 : 5.0;
  const cost = (promptTokens / 1_000_000) * inputRate + (completionTokens / 1_000_000) * outputRate;
  return Number(cost.toFixed(6));
}

export function getClient(overrideApiKey?: string): GoogleGenAI {
  if (!process.env.GEMINI_API_KEY) {
    reloadEnv();
  }
  const apiKey = overrideApiKey || process.env.GEMINI_API_KEY;
  if (!apiKey && !isMockAI()) {
    throw new Error("GEMINI_API_KEY environment variable is not configured.");
  }
  return new GoogleGenAI({
    apiKey: apiKey || "MOCK_KEY",
    apiVersion: getApiVersion(),
  });
}

/**
 * Checks if error on a model is retryable ON THE SAME MODEL (503, 500, timeout).
 */
export function isRetryableSameModelError(err: any): boolean {
  if (!err) return false;
  const msg = (err?.message || "").toLowerCase();
  const status = err?.status || err?.statusCode || err?.code || 0;
  return (
    status === 503 ||
    status === 500 ||
    msg.includes("503") ||
    msg.includes("500") ||
    msg.includes("unavailable") ||
    msg.includes("high demand") ||
    msg.includes("timed out") ||
    msg.includes("timeout") ||
    msg.includes("etimedout") ||
    msg.includes("esockettimedout")
  );
}

/**
 * Retries an async action with exponential backoff + jitter (3 attempts starting at 2s).
 */
export async function executeWithRetry<T>(
  action: () => Promise<T>,
  modelName: string,
  maxAttempts: number = 3,
  initialDelayMs: number = 2000
): Promise<T> {
  let delay = initialDelayMs;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await action();
    } catch (err: any) {
      if (attempt < maxAttempts && isRetryableSameModelError(err)) {
        const jitter = Math.floor(Math.random() * 500);
        const waitTime = delay + jitter;
        console.warn(
          `[Gemini AI] Model '${modelName}' hit retryable error (${explainErrorInPlainWords(err)}). Retrying attempt ${attempt + 1}/${maxAttempts} in ${waitTime}ms...`
        );
        await new Promise((resolve) => setTimeout(resolve, waitTime));
        delay *= 2;
      } else {
        throw err;
      }
    }
  }
  throw new Error(`Exceeded max retry attempts for ${modelName}`);
}

/**
 * Checks if an error warrants moving to the next model in the fallback chain.
 */
export function isFallbackEligibleError(err: any): boolean {
  const msg = (err?.message || "").toLowerCase();
  const status = err?.status || err?.statusCode || err?.code || 0;
  return (
    status === 404 ||
    status === 429 ||
    status === 402 ||
    status === 403 ||
    status === 503 ||
    status === 500 ||
    msg.includes("404") ||
    msg.includes("not found") ||
    msg.includes("not_found") ||
    msg.includes("no longer available") ||
    msg.includes("429") ||
    msg.includes("402") ||
    msg.includes("403") ||
    msg.includes("503") ||
    msg.includes("500") ||
    msg.includes("high demand") ||
    msg.includes("unavailable") ||
    msg.includes("timed out") ||
    msg.includes("timeout") ||
    msg.includes("resource_exhausted") ||
    msg.includes("quota") ||
    msg.includes("rate limit") ||
    msg.includes("limit: 0") ||
    msg.includes("billing") ||
    msg.includes("permission")
  );
}

/**
 * If model fails with 429 and "limit: 0", mark it disabled for 24 hours.
 */
export function handleModelFailure(modelName: string, err: any): void {
  const msg = (err?.message || "").toLowerCase();
  const status = err?.status || err?.statusCode || err?.code || 0;
  if (
    (status === 429 || msg.includes("429") || msg.includes("resource_exhausted")) &&
    (msg.includes("limit: 0") || msg.includes("limit is 0"))
  ) {
    recordDisabledModel(modelName, "Quota exceeded with limit: 0 on Free Tier");
  }
}

export interface AvailableModelInfo {
  id: string; // e.g. "gemini-3.1-pro-preview"
  name: string; // e.g. "models/gemini-3.1-pro-preview"
  displayName: string;
  description?: string;
  supportedActions: string[];
  isImageCapable: boolean;
  inputTokenLimit?: number;
  outputTokenLimit?: number;
}

export async function listAvailableModels(overrideApiKey?: string): Promise<{
  textModels: AvailableModelInfo[];
  imageModels: AvailableModelInfo[];
}> {
  const apiKey = overrideApiKey || process.env.GEMINI_API_KEY;
  if (!apiKey && !isMockAI()) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  if (isMockAI() && !apiKey) {
    const mockList: AvailableModelInfo[] = [
      { id: "gemini-3.1-pro-preview", name: "models/gemini-3.1-pro-preview", displayName: "Gemini 3.1 Pro Preview", supportedActions: ["generateContent"], isImageCapable: false, description: "Next-gen reasoning preview model" },
      { id: "gemini-2.5-pro", name: "models/gemini-2.5-pro", displayName: "Gemini 2.5 Pro", supportedActions: ["generateContent"], isImageCapable: false, description: "Advanced reasoning model" },
      { id: "gemini-2.5-flash", name: "models/gemini-2.5-flash", displayName: "Gemini 2.5 Flash", supportedActions: ["generateContent"], isImageCapable: false, description: "Fast multimodal reasoning" },
      { id: "gemini-3.8-flash", name: "models/gemini-3.8-flash", displayName: "Gemini 3.8 Flash", supportedActions: ["generateContent"], isImageCapable: false, description: "Latest ultra-fast flash model" },
      { id: "gemini-2.5-flash-image", name: "models/gemini-2.5-flash-image", displayName: "Gemini 2.5 Flash Image", supportedActions: ["generateContent"], isImageCapable: true, description: "Image generation model" },
      { id: "imagen-3.0-generate-002", name: "models/imagen-3.0-generate-002", displayName: "Imagen 3.0", supportedActions: ["generateImages"], isImageCapable: true, description: "High fidelity studio image generation" },
    ];
    return {
      textModels: mockList.filter(m => !m.isImageCapable),
      imageModels: mockList.filter(m => m.isImageCapable),
    };
  }

  const client = getClient(apiKey);
  const pager = await client.models.list();
  const all: any[] = [];
  for await (const m of pager) {
    all.push(m);
  }

  const resultModels: AvailableModelInfo[] = all.map((m: any) => {
    const rawName: string = m.name || "";
    const shortId = rawName.replace(/^models\//, "");
    const supportedActions: string[] = m.supportedActions || [];
    const lowerName = rawName.toLowerCase();
    const lowerDisp = (m.displayName || "").toLowerCase();
    const lowerDesc = (m.description || "").toLowerCase();
    const isImageCapable =
      lowerName.includes("image") ||
      lowerName.includes("imagen") ||
      lowerDisp.includes("image") ||
      lowerDisp.includes("imagen") ||
      lowerDesc.includes("image") ||
      supportedActions.includes("generateImages") ||
      supportedActions.includes("editImage");

    return {
      id: shortId,
      name: rawName,
      displayName: m.displayName || shortId,
      description: m.description,
      supportedActions,
      isImageCapable,
      inputTokenLimit: m.inputTokenLimit,
      outputTokenLimit: m.outputTokenLimit,
    };
  });

  const contentModels = resultModels.filter(m =>
    m.supportedActions.length === 0 || m.supportedActions.includes("generateContent")
  );

  const textModels = contentModels.filter(m => !m.isImageCapable);
  const imageModels = resultModels.filter(m => m.isImageCapable);

  return { textModels, imageModels };
}

// Timeout wrapper
async function withTimeout<T>(promise: Promise<T>, timeoutMs: number, operationName: string): Promise<T> {
  let timer: NodeJS.Timeout;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`${operationName} timed out after ${timeoutMs}ms`));
    }, timeoutMs);
  });

  return Promise.race([promise, timeoutPromise]).finally(() => {
    clearTimeout(timer);
  });
}

/**
 * 1. generateText: Text generation with ordered model chain, retry on 503/500/timeout, and fallback notices
 */
export async function generateText(options: GenerateTextOptions): Promise<{
  text: string;
  usage: TokenUsage;
  cost: number;
  usedFallback: boolean;
  modelUsed: string;
  notice?: string;
}> {
  const chain = getTextModelChain(options.model);
  const primaryModel = chain[0];
  const timeoutMs = options.timeoutMs || 60000;

  if (options.runId) {
    await checkRunBudget(options.runId, 0.01);
  }

  if (isMockAI()) {
    const mockText = `[MOCK_AI] Generated text response for prompt: "${options.prompt.slice(0, 80)}..."`;
    const usage = { promptTokens: 50, completionTokens: 100, totalTokens: 150 };
    await logAiCall({
      runId: options.runId,
      jobId: options.jobId,
      callType: "text",
      model: `${primaryModel} (mock)`,
      usedFallback: false,
      promptTokens: usage.promptTokens,
      completionTokens: usage.completionTokens,
      totalTokens: usage.totalTokens,
      cost: 0,
      success: true,
    });
    return {
      text: mockText,
      usage,
      cost: 0,
      usedFallback: false,
      modelUsed: `${primaryModel} (mock)`,
    };
  }

  const client = getClient();

  const callModelSingle = async (modelToUse: string, isFallback: boolean) => {
    return globalAiQueue.enqueue(async () => {
      const response = await withTimeout(
        client.models.generateContent({
          model: modelToUse,
          contents: options.prompt,
          config: {
            systemInstruction: options.systemInstruction,
          },
        }),
        timeoutMs,
        `generateText (${modelToUse})`
      );

      const candidate = response.candidates?.[0];
      const text =
        candidate?.content?.parts?.map((p: any) => p.text).join("") || response.text || "";
      const usageMetadata = response.usageMetadata || {};
      const promptTokens = usageMetadata.promptTokenCount || 0;
      const completionTokens = usageMetadata.candidatesTokenCount || 0;
      const totalTokens = usageMetadata.totalTokenCount || promptTokens + completionTokens;
      const cost = calculateTextCost(modelToUse, promptTokens, completionTokens);

      await logAiCall({
        runId: options.runId,
        jobId: options.jobId,
        callType: "text",
        model: modelToUse,
        usedFallback: isFallback,
        promptTokens,
        completionTokens,
        totalTokens,
        cost,
        success: true,
      });

      return {
        text,
        usage: { promptTokens, completionTokens, totalTokens },
        cost,
        usedFallback: isFallback,
        modelUsed: modelToUse,
        notice: isFallback ? `Used fallback model: ${modelToUse}` : undefined,
      };
    });
  };

  let lastError: any = null;

  for (let i = 0; i < chain.length; i++) {
    const currentModel = chain[i];
    const isFallback = i > 0;

    // Check if model is skipped (e.g. 24h block from limit: 0)
    const skip = isModelSkipped(currentModel);
    if (skip.skipped) {
      console.warn(`[Gemini AI] Skipping model '${currentModel}': ${skip.reason}`);
      continue;
    }

    try {
      return await executeWithRetry(
        () => callModelSingle(currentModel, isFallback),
        currentModel,
        3,
        2000
      );
    } catch (err: any) {
      lastError = err;
      handleModelFailure(currentModel, err);

      await logAiCall({
        runId: options.runId,
        jobId: options.jobId,
        callType: "text",
        model: currentModel,
        usedFallback: isFallback,
        cost: 0,
        success: false,
        error: explainErrorInPlainWords(err),
      });

      if (isFallbackEligibleError(err) && i < chain.length - 1) {
        console.warn(
          `[Gemini AI] Model '${currentModel}' failed (${explainErrorInPlainWords(err)}). Advancing to next model in chain...`
        );
        globalAiQueue.setRateLimitBackoff(2000, `Fallback from ${currentModel}`);
        continue;
      }

      throw err;
    }
  }

  throw lastError || new Error(`All models in chain [${chain.join(", ")}] failed.`);
}

/**
 * 2. generateJSON: Structured JSON validated with Zod, with ordered fallback chain & retry on 503/500/timeout
 */
export async function generateJSON<T>(options: GenerateJSONOptions<T>): Promise<{
  data: T;
  raw: string;
  usage: TokenUsage;
  cost: number;
  usedFallback: boolean;
  modelUsed: string;
  notice?: string;
}> {
  const chain = getTextModelChain(options.model);
  const primaryModel = chain[0];
  const timeoutMs = options.timeoutMs || 60000;

  if (options.runId) {
    await checkRunBudget(options.runId, 0.01);
  }

  if (isMockAI()) {
    const mockRaw = JSON.stringify({
      mock: true,
      message: "Mock structured response",
      timestamp: new Date().toISOString(),
    });
    let parsedData: any;
    try {
      parsedData = options.schema.parse(JSON.parse(mockRaw));
    } catch {
      parsedData = {} as T;
    }

    const usage = { promptTokens: 60, completionTokens: 120, totalTokens: 180 };
    await logAiCall({
      runId: options.runId,
      jobId: options.jobId,
      callType: "json",
      model: `${primaryModel} (mock)`,
      usedFallback: false,
      promptTokens: usage.promptTokens,
      completionTokens: usage.completionTokens,
      totalTokens: usage.totalTokens,
      cost: 0,
      success: true,
    });

    return {
      data: parsedData,
      raw: mockRaw,
      usage,
      cost: 0,
      usedFallback: false,
      modelUsed: `${primaryModel} (mock)`,
    };
  }

  const client = getClient();
  const baseJsonPrompt = `${options.prompt}\n\nIMPORTANT: Respond with pure, valid JSON matching the requested schema only. Do not enclose in markdown code fences if possible, or output strictly parseable JSON.`;

  const executeWithModel = async (modelToUse: string, isFallback: boolean) => {
    let totalPromptTokens = 0;
    let totalCompletionTokens = 0;

    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        const currentPrompt =
          attempt === 1
            ? baseJsonPrompt
            : `${baseJsonPrompt}\n\nATTENTION: The previous response failed JSON parsing. You must return strictly valid JSON.`;

        // If images provided, build multimodal parts
        const contentParts: any[] = [];
        if (options.images && options.images.length > 0) {
          for (const img of options.images) {
            let base64Data = "";
            let mime = img.mimeType || "image/jpeg";
            if (img.buffer) {
              base64Data = img.buffer.toString("base64");
            } else if (img.path) {
              try {
                const fsModule = require("fs");
                const pathModule = require("path");
                const abs = pathModule.isAbsolute(img.path)
                  ? img.path
                  : pathModule.join(process.cwd(), "data", img.path.replace(/^\//, ""));
                if (fsModule.existsSync(abs)) {
                  base64Data = fsModule.readFileSync(abs).toString("base64");
                }
              } catch {}
            }
            if (base64Data) {
              contentParts.push({
                inlineData: {
                  mimeType: mime,
                  data: base64Data,
                },
              });
            }
          }
        }

        const contents =
          contentParts.length > 0
            ? [...contentParts, { text: currentPrompt }]
            : currentPrompt;

        const response = await globalAiQueue.enqueue(async () => {
          return withTimeout(
            client.models.generateContent({
              model: modelToUse,
              contents,
              config: {
                systemInstruction: options.systemInstruction,
                responseMimeType: "application/json",
              },
            }),
            timeoutMs,
            `generateJSON (${modelToUse}, attempt ${attempt})`
          );
        });

        const usageMetadata = response.usageMetadata || {};
        totalPromptTokens += usageMetadata.promptTokenCount || 0;
        totalCompletionTokens += usageMetadata.candidatesTokenCount || 0;

        const rawText =
          response.candidates?.[0]?.content?.parts?.map((p: any) => p.text).join("") ||
          response.text ||
          "";

        let cleaned = rawText.trim();
        if (cleaned.startsWith("```json")) {
          cleaned = cleaned.replace(/^```json\s*/, "").replace(/\s*```$/, "");
        } else if (cleaned.startsWith("```")) {
          cleaned = cleaned.replace(/^```\s*/, "").replace(/\s*```$/, "");
        }

        const parsed = JSON.parse(cleaned);
        const validated = options.schema.parse(parsed);
        const cost = calculateTextCost(modelToUse, totalPromptTokens, totalCompletionTokens);

        await logAiCall({
          runId: options.runId,
          jobId: options.jobId,
          callType: "json",
          model: modelToUse,
          usedFallback: isFallback,
          promptTokens: totalPromptTokens,
          completionTokens: totalCompletionTokens,
          totalTokens: totalPromptTokens + totalCompletionTokens,
          cost,
          success: true,
        });

        return {
          data: validated,
          raw: rawText,
          usage: {
            promptTokens: totalPromptTokens,
            completionTokens: totalCompletionTokens,
            totalTokens: totalPromptTokens + totalCompletionTokens,
          },
          cost,
          usedFallback: isFallback,
          modelUsed: modelToUse,
          notice: isFallback ? `Used fallback model: ${modelToUse}` : undefined,
        };
      } catch (err: any) {
        if (isFallbackEligibleError(err)) {
          throw err;
        }
        if (attempt === 2) {
          throw err;
        }
        console.warn(`[Gemini AI] JSON parse attempt 1 failed (${err.message}), retrying once...`);
      }
    }

    throw new Error(`generateJSON failed on model ${modelToUse} after retry`);
  };

  let lastError: any = null;

  for (let i = 0; i < chain.length; i++) {
    const currentModel = chain[i];
    const isFallback = i > 0;

    const skip = isModelSkipped(currentModel);
    if (skip.skipped) {
      console.warn(`[Gemini AI] Skipping model '${currentModel}': ${skip.reason}`);
      continue;
    }

    try {
      return await executeWithRetry(
        () => executeWithModel(currentModel, isFallback),
        currentModel,
        3,
        2000
      );
    } catch (err: any) {
      lastError = err;
      handleModelFailure(currentModel, err);

      await logAiCall({
        runId: options.runId,
        jobId: options.jobId,
        callType: "json",
        model: currentModel,
        usedFallback: isFallback,
        cost: 0,
        success: false,
        error: explainErrorInPlainWords(err),
      });

      if (isFallbackEligibleError(err) && i < chain.length - 1) {
        console.warn(
          `[Gemini AI] Model '${currentModel}' failed (${explainErrorInPlainWords(err)}). Advancing to next model in chain...`
        );
        globalAiQueue.setRateLimitBackoff(2000, `Fallback from ${currentModel}`);
        continue;
      }

      throw err;
    }
  }

  throw lastError || new Error(`All models in chain [${chain.join(", ")}] failed.`);
}

/**
 * 3. analyzeImages: Multi-image vision analysis with ordered model chain and retries
 */
export async function analyzeImages(options: AnalyzeImagesOptions): Promise<{
  text: string;
  usage: TokenUsage;
  cost: number;
  usedFallback: boolean;
  modelUsed: string;
  notice?: string;
}> {
  const chain = getTextModelChain(options.model);
  const primaryModel = chain[0];
  const timeoutMs = options.timeoutMs || 90000;

  if (options.runId) {
    await checkRunBudget(options.runId, 0.02);
  }

  if (isMockAI()) {
    const mockText = `[MOCK_AI] Analyzed ${options.images.length} images. Detected physical product with standard packaging cues, authentic colors, and visible branding.`;
    const usage = { promptTokens: 300, completionTokens: 150, totalTokens: 450 };
    await logAiCall({
      runId: options.runId,
      jobId: options.jobId,
      callType: "vision",
      model: `${primaryModel} (mock)`,
      usedFallback: false,
      promptTokens: usage.promptTokens,
      completionTokens: usage.completionTokens,
      totalTokens: usage.totalTokens,
      cost: 0,
      success: true,
    });
    return {
      text: mockText,
      usage,
      cost: 0,
      usedFallback: false,
      modelUsed: `${primaryModel} (mock)`,
    };
  }

  const client = getClient();
  const parts: any[] = [];
  for (const img of options.images) {
    let base64Data = img.base64;
    if (!base64Data && img.buffer) {
      base64Data = img.buffer.toString("base64");
    }
    if (base64Data) {
      parts.push({
        inlineData: {
          mimeType: img.mimeType || "image/png",
          data: base64Data,
        },
      });
    }
  }
  parts.push({ text: options.prompt });

  const executeVision = async (modelToUse: string, isFallback: boolean) => {
    return globalAiQueue.enqueue(async () => {
      const result = await withTimeout(
        client.models.generateContent({
          model: modelToUse,
          contents: parts,
          config: {
            systemInstruction: options.systemInstruction,
          },
        }),
        timeoutMs,
        `analyzeImages (${modelToUse})`
      );

      const text =
        result.candidates?.[0]?.content?.parts?.map((p: any) => p.text).join("") ||
        result.text ||
        "";
      const usageMetadata = result.usageMetadata || {};
      const promptTokens = usageMetadata.promptTokenCount || 0;
      const completionTokens = usageMetadata.candidatesTokenCount || 0;
      const totalTokens = usageMetadata.totalTokenCount || promptTokens + completionTokens;
      const cost = calculateTextCost(modelToUse, promptTokens, completionTokens);

      await logAiCall({
        runId: options.runId,
        jobId: options.jobId,
        callType: "vision",
        model: modelToUse,
        usedFallback: isFallback,
        promptTokens,
        completionTokens,
        totalTokens,
        cost,
        success: true,
      });

      return {
        text,
        usage: { promptTokens, completionTokens, totalTokens },
        cost,
        usedFallback: isFallback,
        modelUsed: modelToUse,
        notice: isFallback ? `Used fallback model: ${modelToUse}` : undefined,
      };
    });
  };

  let lastError: any = null;

  for (let i = 0; i < chain.length; i++) {
    const currentModel = chain[i];
    const isFallback = i > 0;

    const skip = isModelSkipped(currentModel);
    if (skip.skipped) {
      console.warn(`[Gemini AI] Skipping vision model '${currentModel}': ${skip.reason}`);
      continue;
    }

    try {
      return await executeWithRetry(
        () => executeVision(currentModel, isFallback),
        currentModel,
        3,
        2000
      );
    } catch (err: any) {
      lastError = err;
      handleModelFailure(currentModel, err);

      await logAiCall({
        runId: options.runId,
        jobId: options.jobId,
        callType: "vision",
        model: currentModel,
        usedFallback: isFallback,
        cost: 0,
        success: false,
        error: explainErrorInPlainWords(err),
      });

      if (isFallbackEligibleError(err) && i < chain.length - 1) {
        console.warn(
          `[Gemini AI] Vision model '${currentModel}' failed (${explainErrorInPlainWords(err)}). Advancing to next model in chain...`
        );
        globalAiQueue.setRateLimitBackoff(2000, `Fallback from ${currentModel}`);
        continue;
      }

      throw err;
    }
  }

  throw lastError || new Error(`All vision models in chain [${chain.join(", ")}] failed.`);
}

/**
 * 4. generateImage: Pluggable image generation (manual | cloudflare | gemini_api)
 */
export async function generateImage(options: GenerateImageOptions): Promise<ImageProviderResult> {
  const provider = getImageProvider();

  const result = await provider.generate(options);

  await logAiCall({
    runId: options.runId,
    jobId: options.jobId,
    callType: "image",
    model: result.modelUsed || provider.name,
    cost: result.cost,
    success: true,
  });

  return result;
}
