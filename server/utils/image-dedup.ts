import sharp from "sharp";
import crypto from "crypto";
import fs from "fs";
import path from "path";

/**
 * Normalizes an Amazon image URL by stripping resolution, cropping, and format modifiers
 * (e.g., "._AC_SL1500_.", "._SX300_SY300_.", "._CR0,0,1000,1000_SX450_.", "._AC_US40_.")
 * so that different sizes of the same image become one canonical URL.
 */
export function normalizeAmazonImageUrl(url: string): string {
  if (!url || typeof url !== "string") return url;
  const cleanUrl = url.split("?")[0].trim();

  // Amazon image modifier pattern: ._[modifiers]_.ext
  const modifierRegex = /\._[A-Za-z0-9_,-]+_\.([a-zA-Z0-9]+)$/i;
  if (modifierRegex.test(cleanUrl)) {
    return cleanUrl.replace(modifierRegex, ".$1");
  }

  return cleanUrl;
}

/**
 * Checks whether an image URL or filename is an icon, sprite, rating graphic, video slate, or play overlay.
 */
export function isIgnoredImageUrl(url: string): boolean {
  if (!url) return true;
  const lower = url.toLowerCase();
  const ignorePatterns = [
    "play-button",
    "play_button",
    "play-icon",
    "play_icon",
    "video-slate",
    "video_slate",
    "videothumb",
    "video-thumb",
    "sprite",
    "transparent-pixel",
    "grey-pixel",
    "star-rating",
    "stars-",
    "icon-",
    "icons/",
    "rating-",
    "loading",
    "spinner",
    "badge",
    "nav-",
    "g-menu-",
  ];

  return ignorePatterns.some((pattern) => lower.includes(pattern));
}

/**
 * Computes an 8x8 average perceptual hash (aHash) for an image buffer using sharp.
 * Produces a 64-character binary string ('0' and '1').
 */
export async function computeAHash(buffer: Buffer): Promise<string> {
  const rawData = await sharp(buffer)
    .resize(8, 8, { fit: "fill" })
    .greyscale()
    .raw()
    .toBuffer();

  let sum = 0;
  for (let i = 0; i < 64; i++) {
    sum += rawData[i];
  }
  const avg = sum / 64;

  let hash = "";
  for (let i = 0; i < 64; i++) {
    hash += rawData[i] >= avg ? "1" : "0";
  }
  return hash;
}

/**
 * Computes the Hamming distance (number of differing bits) between two 64-bit binary strings.
 */
export function hammingDistance(h1: string, h2: string): number {
  if (!h1 || !h2 || h1.length !== h2.length) return 64;
  let diff = 0;
  for (let i = 0; i < h1.length; i++) {
    if (h1[i] !== h2[i]) diff++;
  }
  return diff;
}

/**
 * Computes the SHA-256 hash of a buffer.
 */
export function computeSha256(buffer: Buffer): string {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

/**
 * Determines if a stored photo path was manually uploaded by the user
 * (as opposed to scraped by the scraper).
 */
export function isManualPhoto(photoPath: string): boolean {
  if (!photoPath) return false;
  const filename = path.basename(photoPath);
  return !filename.startsWith("scraped_");
}

export interface ImageDetail {
  path: string;
  absolutePath: string;
  buffer: Buffer;
  width: number;
  height: number;
  maxSide: number;
  area: number;
  byteSize: number;
  sha256: string;
  aHash: string;
  originalIndex: number;
  isManual: boolean;
}

/**
 * Resolves local file path relative to project /data or root.
 */
export function resolveLocalImagePath(relPath: string): string {
  if (path.isAbsolute(relPath) && fs.existsSync(relPath)) {
    return relPath;
  }
  // Remove leading slash if any
  const normalized = relPath.replace(/^\//, "");
  // Check in data folder
  const inData = path.join(process.cwd(), "data", normalized);
  if (fs.existsSync(inData)) return inData;

  const inRoot = path.join(process.cwd(), normalized);
  if (fs.existsSync(inRoot)) return inRoot;

  return inData; // fallback
}

/**
 * Deduplicates a list of product image paths:
 * 1. Checks sharp dimensions, skipping images < 500px on the long side (unless user manually uploaded them)
 * 2. Computes SHA-256 and 8x8 average perceptual hash
 * 3. Compares pairs: if identical SHA-256 or Hamming distance <= 5, keeps the largest version
 * 4. Preserves main image first and gallery page order
 * 5. Caps at 9 images
 * 6. Deletes duplicate files from disk if deleteFromDisk is true
 */
export async function deduplicateStoredPhotos(
  photoPaths: string[],
  options: { deleteFromDisk?: boolean; minDimension?: number } = {}
): Promise<{
  keptPhotos: string[];
  removedPhotos: string[];
  removedCount: number;
  message: string;
}> {
  const { deleteFromDisk = false, minDimension = 500 } = options;

  if (!photoPaths || photoPaths.length === 0) {
    return {
      keptPhotos: [],
      removedPhotos: [],
      removedCount: 0,
      message: "Found 0 unique images. Amazon only exposed 0 images. Drag more photos into the box.",
    };
  }

  const details: ImageDetail[] = [];
  const removedDueToSmall: string[] = [];

  for (let i = 0; i < photoPaths.length; i++) {
    const p = photoPaths[i];
    const absPath = resolveLocalImagePath(p);

    if (!fs.existsSync(absPath)) {
      // If external URL or missing file, keep as is
      continue;
    }

    try {
      const buf = fs.readFileSync(absPath);
      const meta = await sharp(buf).metadata();
      const width = meta.width || 0;
      const height = meta.height || 0;
      const maxSide = Math.max(width, height);
      const isManual = isManualPhoto(p);

      // Skip images < minDimension px on the long side (rule 4) unless manually uploaded
      if (maxSide < minDimension && !isManual) {
        removedDueToSmall.push(p);
        if (deleteFromDisk) {
          try {
            fs.unlinkSync(absPath);
          } catch {}
        }
        continue;
      }

      const sha = computeSha256(buf);
      const aHash = await computeAHash(buf);

      details.push({
        path: p,
        absolutePath: absPath,
        buffer: buf,
        width,
        height,
        maxSide,
        area: width * height,
        byteSize: buf.length,
        sha256: sha,
        aHash,
        originalIndex: i,
        isManual,
      });
    } catch (err) {
      console.error(`[Dedup] Error inspecting image ${p}:`, err);
    }
  }

  // Group duplicates into clusters
  // Each cluster contains indices in `details` that are duplicates of each other
  const clusters: ImageDetail[][] = [];
  const visited = new Set<number>();

  for (let i = 0; i < details.length; i++) {
    if (visited.has(i)) continue;
    const cluster: ImageDetail[] = [details[i]];
    visited.add(i);

    for (let j = i + 1; j < details.length; j++) {
      if (visited.has(j)) continue;

      const isExactSha = details[i].sha256 === details[j].sha256;
      const dist = hammingDistance(details[i].aHash, details[j].aHash);
      const isPerceptualDup = dist <= 5;

      if (isExactSha || isPerceptualDup) {
        cluster.push(details[j]);
        visited.add(j);
      }
    }

    clusters.push(cluster);
  }

  const keptPhotos: string[] = [];
  const removedDuplicates: string[] = [];

  for (const cluster of clusters) {
    // Sort cluster to pick the largest version
    // Priority: 1) max dimension, 2) pixel area, 3) byte size
    cluster.sort((a, b) => {
      if (b.maxSide !== a.maxSide) return b.maxSide - a.maxSide;
      if (b.area !== a.area) return b.area - a.area;
      return b.byteSize - a.byteSize;
    });

    const largest = cluster[0];
    keptPhotos.push(largest.path);

    // Any other image in this cluster is a duplicate to remove
    for (let k = 1; k < cluster.length; k++) {
      const dup = cluster[k];
      removedDuplicates.push(dup.path);
      if (deleteFromDisk) {
        try {
          if (fs.existsSync(dup.absolutePath)) {
            fs.unlinkSync(dup.absolutePath);
          }
        } catch (e) {
          console.error(`[Dedup] Failed to delete duplicate ${dup.absolutePath}:`, e);
        }
      }
    }
  }

  // Preserve original page order as much as possible, capping at 9
  // Sort kept photos by their original index in the details array
  keptPhotos.sort((a, b) => {
    const itemA = details.find((d) => d.path === a);
    const itemB = details.find((d) => d.path === b);
    return (itemA?.originalIndex ?? 0) - (itemB?.originalIndex ?? 0);
  });

  const finalKept = keptPhotos.slice(0, 9);
  const totalRemoved = removedDuplicates.length + removedDueToSmall.length;

  const n = finalKept.length;
  let message = `Found ${n} unique image${n === 1 ? "" : "s"}.`;
  if (n < 3) {
    message += ` Amazon only exposed ${n} image${n === 1 ? "" : "s"}. Drag more photos into the box.`;
  }

  return {
    keptPhotos: finalKept,
    removedPhotos: [...removedDuplicates, ...removedDueToSmall],
    removedCount: totalRemoved,
    message,
  };
}
