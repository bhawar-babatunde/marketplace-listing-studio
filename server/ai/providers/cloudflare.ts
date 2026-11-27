import { ImageProvider, GenerateImageOptions, ImageProviderResult } from "./types";
import sharp from "sharp";

export class CloudflareImageProvider implements ImageProvider {
  name = "cloudflare" as const;
  displayName = "Cloudflare Workers AI (Flux-1-Schnell)";
  description = "Fast background/scene generation using flux-1-schnell. Cannot reproduce your product from photos.";
  isManual = false;
  warning = "Cannot reproduce your product from photos. Use only for scenes, textures, or generic backgrounds.";

  async generate(options: GenerateImageOptions): Promise<ImageProviderResult> {
    const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
    const apiToken = process.env.CLOUDFLARE_API_TOKEN;

    if (process.env.MOCK_AI === "true" || !accountId || !apiToken) {
      if (!accountId || !apiToken) {
        if (process.env.MOCK_AI !== "true") {
          throw new Error("CLOUDFLARE_ACCOUNT_ID or CLOUDFLARE_API_TOKEN is not configured.");
        }
      }

      // Generate mock scene image
      const mockBuf = await sharp({
        create: {
          width: 1024,
          height: 1024,
          channels: 4,
          background: { r: 210, g: 220, b: 230, alpha: 1 },
        },
      })
        .png()
        .toBuffer();

      return {
        images: [mockBuf],
        cost: 0,
        source: "cloudflare",
        modelUsed: "@cf/black-forest-labs/flux-1-schnell (mock)",
        warning: this.warning,
      };
    }

    const url = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/@cf/black-forest-labs/flux-1-schnell`;

    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        prompt: options.prompt,
        num_steps: 4,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Cloudflare AI error (${res.status}): ${errText}`);
    }

    const contentType = res.headers.get("content-type") || "";
    let imageBuffer: Buffer;

    if (contentType.includes("application/json")) {
      const json = await res.json();
      if (json.result?.image) {
        imageBuffer = Buffer.from(json.result.image, "base64");
      } else {
        throw new Error("No image field in Cloudflare AI response: " + JSON.stringify(json));
      }
    } else {
      // Binary PNG/JPEG stream
      const arrayBuf = await res.arrayBuffer();
      imageBuffer = Buffer.from(arrayBuf);
    }

    // Convert to standard PNG if needed
    const pngBuffer = await sharp(imageBuffer).png().toBuffer();

    return {
      images: [pngBuffer],
      cost: 0.005, // Cloudflare Workers AI pricing is fractions of a cent
      source: "cloudflare",
      modelUsed: "@cf/black-forest-labs/flux-1-schnell",
      warning: this.warning,
    };
  }
}
