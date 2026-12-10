import { parseExifDate } from "@/domain/media/media";

export interface ProcessedImage { full: Blob; thumb: Blob; width: number; height: number; takenAt: number | null; lat: number | null; lng: number | null }

async function encode(bitmap: ImageBitmap, max: number, quality: number): Promise<{ blob: Blob; w: number; h: number }> {
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale)), h = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas unavailable");
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h); // JPEG has no alpha
  ctx.drawImage(bitmap, 0, 0, w, h);
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", quality));
  if (!blob) throw new Error("encode failed");
  return { blob, w, h };
}

/**
 * Re-encodes to JPEG (max 1920px) + thumbnail (360px). Re-encoding drops ALL EXIF from the stored copy;
 * GPS/date are read from the original once and returned separately as private suggestion data.
 */
export async function processImage(file: File): Promise<ProcessedImage> {
  let lat: number | null = null, lng: number | null = null, takenAt: number | null = null;
  try {
    const exifr = (await import("exifr")).default;
    const gps = await exifr.gps(file);
    if (gps && Number.isFinite(gps.latitude) && Number.isFinite(gps.longitude) && Math.abs(gps.latitude) <= 90 && Math.abs(gps.longitude) <= 180) { lat = gps.latitude; lng = gps.longitude; }
    const t = await exifr.parse(file, ["DateTimeOriginal"]);
    takenAt = parseExifDate(t?.DateTimeOriginal);
  } catch { /* metadata is optional */ }
  const bitmap = await createImageBitmap(file); // throws for non-decodable files
  try {
    const full = await encode(bitmap, 1920, 0.82);
    const thumb = await encode(bitmap, 360, 0.7);
    return { full: full.blob, thumb: thumb.blob, width: full.w, height: full.h, takenAt, lat, lng };
  } finally { bitmap.close(); }
}
