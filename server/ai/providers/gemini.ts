import { ImageProvider, GenerateImageOptions, ImageProviderResult } from "./types";
import { GoogleGenAI } from "@google/genai";
import sharp from "sharp";

export class GeminiApiImageProvider implements ImageProvider {
  name = "gemini_api" as const;
  displayName = "Google Gemini Imagen API";
  description = "Official Imagen 3 API via Google AI Studio. Note: Gemini image models have no free tier.";
  isManual = false;
  warning = "Gemini image models have no free API tier. Calling this API incurs Google Cloud billing.";

  async generate(options: GenerateImageOptions): Promise<ImageProviderResult> {
    const apiKey = process.env.GEMINI_API_KEY;
    const model = options.model || process.env.GEMINI_IMAGE_MODEL || "imagen-3.0-generate-002";
    const count = options.numberOfImages || 1;
    const aspectRatio = options.aspectRatio || "1:1";

    if (process.env.MOCK_AI === "true" || !apiKey) {
      if (!apiKey && process.env.MOCK_AI !== "true") {
        throw new Error("GEMINI_API_KEY is not configured for Gemini Image API.");
      }

      const mockBuf = await sharp({
        create: {
          width: 1000,
          height: 1000,
          channels: 4,
          background: { r: 230, g: 230, b: 230, alpha: 1 },
        },
      })
        .png()
        .toBuffer();

      return {
        images: [mockBuf],
        cost: 0,
        source: "gemini_api",
        modelUsed: `${model} (mock)`,
        warning: this.warning,
      };
    }

    const client = new GoogleGenAI({
      apiKey,
      apiVersion: process.env.GEMINI_API_VERSION || "v1beta",
    });

    const result = await client.models.generateImages({
      model,
      prompt: options.prompt,
      config: {
        numberOfImages: count,
        aspectRatio: aspectRatio as any,
        outputMimeType: "image/png",
      },
    });

    const buffers: Buffer[] = [];
    const generatedImages = result.generatedImages || [];

    for (const img of generatedImages) {
      if (img.image?.imageBytes) {
        buffers.push(Buffer.from(img.image.imageBytes, "base64"));
      }
    }

    if (buffers.length === 0) {
      throw new Error("No image data returned from Gemini Imagen model.");
    }

    const cost = Number((buffers.length * 0.03).toFixed(4));

    return {
      images: buffers,
      cost,
      source: "gemini_api",
      modelUsed: model,
      warning: this.warning,
    };
  }
}
