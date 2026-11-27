import { NextResponse } from "next/server";
import fs from "fs";
import path from "path";
import { getWorkerStatus } from "@/server/utils/env";

export async function GET() {
  const workerInfo = getWorkerStatus();
  const webMode =
    process.env.MOCK_AI === "true" || !process.env.GEMINI_API_KEY ? "MOCK" : "LIVE";
  const workerMode = workerInfo.mode;
  const isWorkerRunning = workerInfo.isRunning;
  const modeMismatch = isWorkerRunning && webMode !== workerMode;

  return NextResponse.json({
    apiKeyMasked: process.env.GEMINI_API_KEY ? "••••••••••••••••" : "",
    apiKeyConfigured: Boolean(process.env.GEMINI_API_KEY),
    apiVersion: process.env.GEMINI_API_VERSION || "v1beta",
    textModel: process.env.GEMINI_TEXT_MODEL || "gemini-3.1-pro-preview",
    textFallbackModel: process.env.GEMINI_TEXT_FALLBACK_MODEL || "gemini-2.5-flash",
    textModelChain: process.env.GEMINI_TEXT_MODEL_CHAIN || "gemini-3.5-flash,gemini-3.8-flash,gemini-2.5-flash",
    imageProvider: process.env.IMAGE_PROVIDER || "manual",
    imageModel: process.env.GEMINI_IMAGE_MODEL || "imagen-3.0-generate-002",
    cloudflareAccountId: process.env.CLOUDFLARE_ACCOUNT_ID || "",
    cloudflareApiToken: process.env.CLOUDFLARE_API_TOKEN ? "••••••••••••••••" : "",
    cloudflareConfigured: Boolean(
      process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_API_TOKEN
    ),
    mockAi: process.env.MOCK_AI === "true",
    webMode,
    workerMode,
    workerRunning: isWorkerRunning,
    workerLastHeartbeat: workerInfo.status?.lastHeartbeatAt || null,
    modeMismatch,
    outputFolder: process.env.OUTPUT_FOLDER || "./data/exports",
    maxCost: process.env.MAX_COST_PER_RUN || "5.00",
    defaultTitleFormat: process.env.DEFAULT_TITLE_FORMAT || "amazon_2026",
    classicTitleLimit: parseInt(process.env.CLASSIC_TITLE_LIMIT || "200", 10),
    amazon2026ItemNameLimit: parseInt(process.env.AMAZON_2026_ITEM_NAME_LIMIT || "75", 10),
    amazon2026HighlightsLimit: parseInt(process.env.AMAZON_2026_HIGHLIGHTS_LIMIT || "125", 10),
    titleOverridesJson: process.env.TITLE_LIMIT_OVERRIDES_JSON || "{}",
  });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      apiKey,
      apiVersion,
      textModel,
      textFallbackModel,
      textModelChain,
      imageProvider,
      imageModel,
      cloudflareAccountId,
      cloudflareApiToken,
      mockAi,
      outputFolder,
      maxCost,
      defaultTitleFormat,
      classicTitleLimit,
      amazon2026ItemNameLimit,
      amazon2026HighlightsLimit,
      titleOverridesJson,
    } = body;

    // Update in-memory process.env if provided and not masked
    if (typeof apiKey === "string" && apiKey.trim() && !apiKey.startsWith("••")) {
      process.env.GEMINI_API_KEY = apiKey.trim();
    }
    if (apiVersion !== undefined) {
      process.env.GEMINI_API_VERSION = apiVersion.trim() || "v1beta";
    }
    if (textModel !== undefined) process.env.GEMINI_TEXT_MODEL = textModel.trim();
    if (textFallbackModel !== undefined) process.env.GEMINI_TEXT_FALLBACK_MODEL = textFallbackModel.trim();
    if (textModelChain !== undefined) process.env.GEMINI_TEXT_MODEL_CHAIN = textModelChain.trim();
    if (imageProvider !== undefined) process.env.IMAGE_PROVIDER = imageProvider;
    if (imageModel !== undefined) process.env.GEMINI_IMAGE_MODEL = imageModel.trim();
    if (cloudflareAccountId !== undefined)
      process.env.CLOUDFLARE_ACCOUNT_ID = cloudflareAccountId;
    if (typeof cloudflareApiToken === "string" && cloudflareApiToken.trim() && !cloudflareApiToken.startsWith("••")) {
      process.env.CLOUDFLARE_API_TOKEN = cloudflareApiToken.trim();
    }
    if (mockAi !== undefined) process.env.MOCK_AI = mockAi ? "true" : "false";
    if (outputFolder !== undefined) process.env.OUTPUT_FOLDER = outputFolder;
    if (maxCost !== undefined) process.env.MAX_COST_PER_RUN = String(maxCost);

    if (defaultTitleFormat !== undefined)
      process.env.DEFAULT_TITLE_FORMAT = defaultTitleFormat;
    if (classicTitleLimit !== undefined)
      process.env.CLASSIC_TITLE_LIMIT = String(classicTitleLimit);
    if (amazon2026ItemNameLimit !== undefined)
      process.env.AMAZON_2026_ITEM_NAME_LIMIT = String(amazon2026ItemNameLimit);
    if (amazon2026HighlightsLimit !== undefined)
      process.env.AMAZON_2026_HIGHLIGHTS_LIMIT = String(amazon2026HighlightsLimit);
    if (titleOverridesJson !== undefined)
      process.env.TITLE_LIMIT_OVERRIDES_JSON = typeof titleOverridesJson === "string" ? titleOverridesJson : JSON.stringify(titleOverridesJson);

    // Persist to .env file
    const envPath = path.resolve(process.cwd(), ".env");
    const envContent = [
      `GEMINI_API_KEY=${process.env.GEMINI_API_KEY || ""}`,
      `GEMINI_API_VERSION=${process.env.GEMINI_API_VERSION || "v1beta"}`,
      `GEMINI_TEXT_MODEL=${process.env.GEMINI_TEXT_MODEL || "gemini-3.1-pro-preview"}`,
      `GEMINI_TEXT_FALLBACK_MODEL=${process.env.GEMINI_TEXT_FALLBACK_MODEL || "gemini-2.5-flash"}`,
      `GEMINI_TEXT_MODEL_CHAIN=${process.env.GEMINI_TEXT_MODEL_CHAIN || "gemini-3.5-flash,gemini-3.8-flash,gemini-2.5-flash"}`,
      `IMAGE_PROVIDER=${process.env.IMAGE_PROVIDER || "manual"}`,
      `GEMINI_IMAGE_MODEL=${process.env.GEMINI_IMAGE_MODEL || "imagen-3.0-generate-002"}`,
      `CLOUDFLARE_ACCOUNT_ID=${process.env.CLOUDFLARE_ACCOUNT_ID || ""}`,
      `CLOUDFLARE_API_TOKEN=${process.env.CLOUDFLARE_API_TOKEN || ""}`,
      `MOCK_AI=${process.env.MOCK_AI === "true" ? "true" : "false"}`,
      `OUTPUT_FOLDER=${process.env.OUTPUT_FOLDER || "./data/exports"}`,
      `MAX_COST_PER_RUN=${process.env.MAX_COST_PER_RUN || "5.00"}`,
      `DEFAULT_TITLE_FORMAT=${process.env.DEFAULT_TITLE_FORMAT || "amazon_2026"}`,
      `CLASSIC_TITLE_LIMIT=${process.env.CLASSIC_TITLE_LIMIT || "200"}`,
      `AMAZON_2026_ITEM_NAME_LIMIT=${process.env.AMAZON_2026_ITEM_NAME_LIMIT || "75"}`,
      `AMAZON_2026_HIGHLIGHTS_LIMIT=${process.env.AMAZON_2026_HIGHLIGHTS_LIMIT || "125"}`,
      `TITLE_LIMIT_OVERRIDES_JSON=${process.env.TITLE_LIMIT_OVERRIDES_JSON || "{}"}`,
    ].join("\n");

    fs.writeFileSync(envPath, envContent, "utf-8");

    return NextResponse.json({
      success: true,
      message: "Settings saved to .env and applied in runtime.",
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to save settings" },
      { status: 500 }
    );
  }
}
