import { NextResponse } from "next/server";
import { GoogleGenAI } from "@google/genai";
import {
  getApiVersion,
  isMockAI,
  getTextModel,
  getTextModelChain,
  isModelSkipped,
  handleModelFailure,
  explainErrorInPlainWords,
  executeWithRetry,
} from "@/server/ai/gemini";
import { getImageProvider } from "@/server/ai/providers";

export interface ModelTestResult {
  model: string;
  status: "PASS" | "FAIL" | "SKIPPED";
  reason: string;
  isPrimary: boolean;
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const {
      apiKey,
      textModel,
      textModelChain,
      imageProvider,
      imageModel,
      cloudflareAccountId,
      cloudflareApiToken,
      mockAi,
    } = body;

    const effectiveApiKey =
      typeof apiKey === "string" && apiKey.trim().length > 0 && !apiKey.startsWith("••")
        ? apiKey.trim()
        : process.env.GEMINI_API_KEY;

    const primaryModelName = (textModel || getTextModel()).replace(/^models\//, "").trim();

    // Resolve models chain to test
    const chainInput = typeof textModelChain === "string" ? textModelChain : process.env.GEMINI_TEXT_MODEL_CHAIN;
    const chainList: string[] = [primaryModelName];
    if (chainInput) {
      for (const m of chainInput.split(",")) {
        const clean = m.trim().replace(/^models\//, "");
        if (clean && !chainList.includes(clean)) {
          chainList.push(clean);
        }
      }
    }

    const isMock = mockAi === true || (!effectiveApiKey && isMockAI());

    const modelResults: ModelTestResult[] = [];

    if (isMock) {
      for (let i = 0; i < chainList.length; i++) {
        modelResults.push({
          model: chainList[i],
          status: "PASS",
          reason: "Mock AI mode active (simulated successful response).",
          isPrimary: i === 0,
        });
      }
    } else {
      if (!effectiveApiKey) {
        return NextResponse.json(
          {
            success: false,
            error: "GEMINI_API_KEY is not configured.",
            models: chainList.map((m, i) => ({
              model: m,
              status: "FAIL",
              reason: "Google Gemini API key is missing or not provided.",
              isPrimary: i === 0,
            })),
          },
          { status: 400 }
        );
      }

      const client = new GoogleGenAI({
        apiKey: effectiveApiKey,
        apiVersion: getApiVersion(),
      });

      // Test each model in the chain independently
      for (let i = 0; i < chainList.length; i++) {
        const modelToTest = chainList[i];
        const isPrimary = i === 0;

        // Check if skipped for 24 hours
        const skipCheck = isModelSkipped(modelToTest);
        if (skipCheck.skipped) {
          modelResults.push({
            model: modelToTest,
            status: "SKIPPED",
            reason: skipCheck.reason || "Disabled for 24h due to limit: 0",
            isPrimary,
          });
          continue;
        }

        const startTime = Date.now();
        try {
          // Use retry with exponential backoff on 503/500/timeout
          const res = await executeWithRetry(
            async () => {
              return await client.models.generateContent({
                model: modelToTest,
                contents: "Respond with 'OK' in 1 word.",
              });
            },
            modelToTest,
            3,
            2000
          );

          const durationMs = Date.now() - startTime;
          const output = res.text?.trim() || "OK";
          modelResults.push({
            model: modelToTest,
            status: "PASS",
            reason: `Connected successfully in ${durationMs}ms (response: "${output}").`,
            isPrimary,
          });
        } catch (err: any) {
          handleModelFailure(modelToTest, err);
          const plainReason = explainErrorInPlainWords(err);
          modelResults.push({
            model: modelToTest,
            status: "FAIL",
            reason: plainReason,
            isPrimary,
          });
        }
      }
    }

    // Test Image Provider
    const currentProviderName = imageProvider || process.env.IMAGE_PROVIDER || "manual";
    let imageResult: any = {
      tested: false,
      pass: true,
      provider: currentProviderName,
      message: "Manual provider active — no API connection needed. Prompts can be copied to gemini.google.com and images dropped into FileDropzone.",
    };

    if (currentProviderName !== "manual" && !isMock) {
      try {
        const origCfAcc = process.env.CLOUDFLARE_ACCOUNT_ID;
        const origCfTok = process.env.CLOUDFLARE_API_TOKEN;
        const origImgModel = process.env.GEMINI_IMAGE_MODEL;
        if (cloudflareAccountId) process.env.CLOUDFLARE_ACCOUNT_ID = cloudflareAccountId;
        if (cloudflareApiToken) process.env.CLOUDFLARE_API_TOKEN = cloudflareApiToken;
        if (imageModel) process.env.GEMINI_IMAGE_MODEL = imageModel;

        const providerInstance = getImageProvider(currentProviderName);
        const imgGenRes = await providerInstance.generate({
          prompt: "A minimalist ceramic product cube on white studio background",
          numberOfImages: 1,
          aspectRatio: "1:1",
        });

        imageResult = {
          tested: true,
          pass: true,
          provider: currentProviderName,
          modelUsed: imgGenRes.modelUsed,
          cost: imgGenRes.cost,
          warning: imgGenRes.warning,
          thumbnail: imgGenRes.images[0] ? `data:image/png;base64,${imgGenRes.images[0].toString("base64")}` : null,
          message: `${providerInstance.displayName} verified successfully!`,
        };

        process.env.CLOUDFLARE_ACCOUNT_ID = origCfAcc;
        process.env.CLOUDFLARE_API_TOKEN = origCfTok;
        process.env.GEMINI_IMAGE_MODEL = origImgModel;
      } catch (imgErr: any) {
        imageResult = {
          tested: true,
          pass: false,
          provider: currentProviderName,
          error: explainErrorInPlainWords(imgErr),
          message: `Image provider '${currentProviderName}' test failed.`,
        };
      }
    }

    const hasAnyPass = modelResults.some((m) => m.status === "PASS");

    return NextResponse.json({
      success: hasAnyPass,
      mode: isMock ? "MOCK_AI" : "LIVE",
      models: modelResults,
      imageProvider: imageResult,
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        error: explainErrorInPlainWords(error),
      },
      { status: 500 }
    );
  }
}
