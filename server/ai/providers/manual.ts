import { ImageProvider, GenerateImageOptions, ImageProviderResult } from "./types";
import sharp from "sharp";

export class ManualImageProvider implements ImageProvider {
  name = "manual" as const;
  displayName = "Manual (Recommended)";
  description = "Generate images on gemini.google.com using provided prompts and photos, then drop results into FileDropzone.";
  isManual = true;

  async generate(options: GenerateImageOptions): Promise<ImageProviderResult> {
    // Generate placeholder graphic for testing / preview
    const count = options.numberOfImages || 1;
    const buffers: Buffer[] = [];

    let width = 1000;
    let height = 1000;
    if (options.aspectRatio === "16:9") {
      width = 1920;
      height = 1080;
    } else if (options.aspectRatio === "9:16") {
      width = 1080;
      height = 1920;
    }

    for (let i = 0; i < count; i++) {
      const buf = await sharp({
        create: {
          width,
          height,
          channels: 4,
          background: { r: 240, g: 240, b: 240, alpha: 1 },
        },
      })
        .png()
        .toBuffer();
      buffers.push(buf);
    }

    return {
      images: buffers,
      cost: 0,
      source: "manual",
      modelUsed: "manual (gemini.google.com)",
      notice: "Manual mode: Copy the prompt, generate at gemini.google.com, and drop the resulting photo into the slot dropzone.",
    };
  }
}

/**
 * Generates a unified Markdown file containing all 7 visual slot prompts
 * and required photo attachments for batch downloading.
 */
export function generateAllPromptsMarkdown(
  productTitle: string,
  slots: Array<{
    slot: number;
    title: string;
    role?: string;
    prompt: string;
    photosToAttach?: string[];
  }>
): string {
  const lines: string[] = [
    `# Listing Studio Visual Generation Prompts`,
    `**Product:** ${productTitle}`,
    `**Generated:** ${new Date().toLocaleString()}`,
    `**Instructions:** Copy each prompt into [gemini.google.com](https://gemini.google.com), attach the specified reference photos, and save the downloaded images back into Listing Studio.\n`,
    `---`,
  ];

  for (const s of slots) {
    lines.push(`\n## Slot ${s.slot}: ${s.title}${s.role ? ` (${s.role.toUpperCase()})` : ""}`);
    if (s.photosToAttach && s.photosToAttach.length > 0) {
      lines.push(`**Attach Reference Photos:** ${s.photosToAttach.join(", ")}`);
    } else {
      lines.push(`**Attach Reference Photos:** Main product angles (front, side, packaging)`);
    }
    lines.push(`\n\`\`\`text\n${s.prompt}\n\`\`\``);
    lines.push(`\n---`);
  }

  return lines.join("\n");
}
