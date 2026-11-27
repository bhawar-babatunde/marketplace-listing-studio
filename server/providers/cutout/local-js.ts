import { CutoutProvider } from "./types";
import sharp from "sharp";

export class LocalJsCutoutProvider implements CutoutProvider {
  name = "local_js";
  displayName = "Local JS Cutout Provider";

  async removeBackground(imageBuffer: Buffer, mimeType: string = "image/png"): Promise<Buffer> {
    return this.smartSharpCutout(imageBuffer);
  }

  // Fast, local, dependable background cutout for product photography
  private async smartSharpCutout(imageBuffer: Buffer): Promise<Buffer> {
    const img = sharp(imageBuffer);
    const metadata = await img.metadata();
    const raw = await img.ensureAlpha().raw().toBuffer();

    const width = metadata.width || 1;
    const height = metadata.height || 1;
    const channels = 4;

    // Detect background color by sampling perimeter pixels
    let cornerR = (raw[0] + raw[(width - 1) * 4] + raw[(height - 1) * width * 4]) / 3;
    let cornerG = (raw[1] + raw[(width - 1) * 4 + 1] + raw[(height - 1) * width * 4 + 1]) / 3;
    let cornerB = (raw[2] + raw[(width - 1) * 4 + 2] + raw[(height - 1) * width * 4 + 2]) / 3;

    // Sample top edge and bottom edge average
    let edgeR = 0, edgeG = 0, edgeB = 0, count = 0;
    for (let x = 0; x < width; x += 5) {
      const topIdx = x * 4;
      const botIdx = ((height - 1) * width + x) * 4;
      edgeR += raw[topIdx] + raw[botIdx];
      edgeG += raw[topIdx + 1] + raw[botIdx + 1];
      edgeB += raw[topIdx + 2] + raw[botIdx + 2];
      count += 2;
    }
    const bgR = count > 0 ? edgeR / count : cornerR;
    const bgG = count > 0 ? edgeG / count : cornerG;
    const bgB = count > 0 ? edgeB / count : cornerB;

    const outBuffer = Buffer.from(raw);

    for (let i = 0; i < outBuffer.length; i += channels) {
      const r = outBuffer[i];
      const g = outBuffer[i + 1];
      const b = outBuffer[i + 2];

      const dist = Math.sqrt((r - bgR) ** 2 + (g - bgG) ** 2 + (b - bgB) ** 2);
      if (dist < 28) {
        outBuffer[i + 3] = 0; // Completely transparent background
      } else if (dist < 46) {
        outBuffer[i + 3] = Math.round(((dist - 28) / 18) * 255); // Feathered transition
      }
    }

    return await sharp(outBuffer, { raw: { width, height, channels: 4 } })
      .png()
      .toBuffer();
  }
}
