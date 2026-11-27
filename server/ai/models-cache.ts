import fs from "fs";
import path from "path";

export interface DisabledModelEntry {
  model: string;
  disabledAt: number;
  until: number;
  reason: string;
}

const DISABLED_MODELS_FILE = path.resolve(process.cwd(), "data", "disabled_models.json");

// In-memory cache
let memoryCache: Record<string, DisabledModelEntry> | null = null;

function loadCache(): Record<string, DisabledModelEntry> {
  if (memoryCache !== null) {
    return memoryCache;
  }
  try {
    if (fs.existsSync(DISABLED_MODELS_FILE)) {
      const raw = fs.readFileSync(DISABLED_MODELS_FILE, "utf-8");
      memoryCache = JSON.parse(raw);
      return memoryCache || {};
    }
  } catch (err) {
    console.warn("[Models Cache] Could not read disabled_models.json:", err);
  }
  memoryCache = {};
  return memoryCache;
}

function persistCache(): void {
  try {
    const dir = path.dirname(DISABLED_MODELS_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    fs.writeFileSync(DISABLED_MODELS_FILE, JSON.stringify(memoryCache || {}, null, 2), "utf-8");
  } catch (err) {
    console.warn("[Models Cache] Could not persist disabled_models.json:", err);
  }
}

/**
 * Record a model as disabled for 24 hours (e.g. on 429 with "limit: 0").
 */
export function recordDisabledModel(model: string, reason: string): void {
  const clean = model.replace(/^models\//, "");
  const cache = loadCache();
  const now = Date.now();
  const until = now + 24 * 60 * 60 * 1000; // 24 hours

  cache[clean] = {
    model: clean,
    disabledAt: now,
    until,
    reason,
  };
  persistCache();
  console.warn(`[Models Cache] Model '${clean}' marked disabled for 24h: ${reason}`);
}

/**
 * Check if a model is currently disabled/skipped.
 */
export function isModelSkipped(model: string): {
  skipped: boolean;
  reason?: string;
  until?: number;
  hoursLeft?: number;
} {
  const clean = model.replace(/^models\//, "");
  const cache = loadCache();
  const entry = cache[clean];
  if (!entry) {
    return { skipped: false };
  }

  const now = Date.now();
  if (now < entry.until) {
    const hoursLeft = Math.max(1, Math.ceil((entry.until - now) / (1000 * 60 * 60)));
    return {
      skipped: true,
      reason: `${entry.reason} (skipped for ~${hoursLeft}h)`,
      until: entry.until,
      hoursLeft,
    };
  }

  // Expired: clean up
  delete cache[clean];
  persistCache();
  return { skipped: false };
}

export function getDisabledModels(): Record<string, DisabledModelEntry> {
  return { ...loadCache() };
}

export function clearDisabledModel(model: string): void {
  const clean = model.replace(/^models\//, "");
  const cache = loadCache();
  if (cache[clean]) {
    delete cache[clean];
    persistCache();
  }
}

export function clearAllDisabledModels(): void {
  memoryCache = {};
  persistCache();
}

/**
 * Format any Gemini API error into plain, human-friendly words.
 */
export function explainErrorInPlainWords(err: any): string {
  if (!err) return "Unknown error occurred";
  if (typeof err === "string") return err;

  const rawMsg = err.message || "";
  let extractedMsg = rawMsg;
  let code = err.status || err.statusCode || err.code;

  try {
    const parsed = JSON.parse(rawMsg);
    if (parsed.error?.message) {
      extractedMsg = parsed.error.message;
      if (!code && parsed.error.code) code = parsed.error.code;
    }
  } catch {}

  const lower = (extractedMsg + " " + (err.status || "")).toLowerCase();

  if (lower.includes("limit: 0") || lower.includes("limit is 0")) {
    return "Free tier quota is 0 requests/day for this model (requires Google Cloud billing or paid tier). Skipped for 24h.";
  }

  if (code === 404 || lower.includes("not found") || lower.includes("no longer available")) {
    return "Model is deprecated, renamed, or not found on this API version.";
  }

  if (code === 503 || lower.includes("503") || lower.includes("high demand") || lower.includes("unavailable")) {
    return "Model is currently experiencing high demand at Google (503). Retried 3 times with exponential backoff before failing.";
  }

  if (code === 500 || lower.includes("500") || lower.includes("internal error")) {
    return "Google server encountered an internal error (500). Retried 3 times with exponential backoff.";
  }

  if (lower.includes("timed out") || lower.includes("timeout") || lower.includes("etimedout")) {
    return "Request timed out waiting for Google API response. Retried 3 times with exponential backoff.";
  }

  if (code === 429 || lower.includes("429") || lower.includes("resource_exhausted") || lower.includes("quota")) {
    return "Rate limit or quota exceeded (429). Please wait for quota refresh or check your plan.";
  }

  if (code === 403 || code === 402 || lower.includes("permission") || lower.includes("billing")) {
    return "API key does not have permission or billing enabled for this model (403/402).";
  }

  // Clean fallback message without raw json
  return extractedMsg.replace(/\{"error":\{.*"message":"([^"]+)".*\}\}/, "$1").slice(0, 200);
}
