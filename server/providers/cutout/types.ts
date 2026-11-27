export interface CutoutProvider {
  name: string;
  displayName: string;
  removeBackground(imageBuffer: Buffer, mimeType?: string): Promise<Buffer>;
}
