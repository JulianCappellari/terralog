import { z } from "zod";
import type { CityRef, PartialDate } from "../types";
import { haversineKm } from "../geo/geodesy";

export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const MAX_BATCH = 30;
/** SVG is deliberately excluded (script vector); HEIC is not decodable by most browsers. */
export const ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp", "image/gif"] as const;

export const mediaSchema = z.object({
  id: z.string().uuid(),
  placeId: z.string().uuid().nullable(),
  tripId: z.string().uuid().nullable(),
  visitId: z.string().uuid().nullable(),
  name: z.string().max(200),
  mime: z.string(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  size: z.number().int().nonnegative(),
  takenAt: z.number().nullable(),
  favorite: z.boolean().default(false),
  /** Private EXIF position used only to suggest a place; wiped once confirmed or dismissed. */
  exifLat: z.number().min(-90).max(90).nullable(),
  exifLng: z.number().min(-180).max(180).nullable(),
  createdAt: z.number(),
});
export type MediaMeta = z.infer<typeof mediaSchema> & { thumb?: Blob };

export type FileCheck = { ok: true } | { ok: false; reason: "type" | "size" | "empty" };
export function validateFile(f: { type: string; size: number }): FileCheck {
  if (!(ALLOWED_MIME as readonly string[]).includes(f.type)) return { ok: false, reason: "type" };
  if (f.size === 0) return { ok: false, reason: "empty" };
  if (f.size > MAX_FILE_BYTES) return { ok: false, reason: "size" };
  return { ok: true };
}

export interface PhotoSuggestion { assetId: string; city: CityRef; distanceKm: number }

/**
 * Suggests a city for a coordinate. Reference data contains districts/suburbs, so the closest entry is often not
 * the city a person means: among cities within `bigKm` the most populous wins; otherwise the nearest within
 * `maxKm`. Heuristic only (the user always confirms). O(n) scan (n ≈ 4.5k). Returns null when nothing is near.
 */
export function nearestCity(lat: number, lng: number, cities: CityRef[], maxKm = 60, bigKm = 30): { city: CityRef; km: number } | null {
  let nearest: { city: CityRef; km: number } | null = null;
  let biggest: { city: CityRef; km: number } | null = null;
  for (const c of cities) {
    if (Math.abs(c.lat - lat) > 1) continue; // cheap prefilter (~111 km per degree)
    const km = haversineKm([lng, lat], [c.lng, c.lat]);
    if (km > maxKm) continue;
    if (!nearest || km < nearest.km) nearest = { city: c, km };
    if (km <= bigKm && (!biggest || c.population > biggest.city.population)) biggest = { city: c, km };
  }
  return biggest ?? nearest;
}

export function suggestionsFor(assets: MediaMeta[], cities: CityRef[]): PhotoSuggestion[] {
  const out: PhotoSuggestion[] = [];
  for (const a of assets) {
    if (a.placeId || a.exifLat === null || a.exifLng === null) continue;
    const n = nearestCity(a.exifLat, a.exifLng, cities);
    if (n) out.push({ assetId: a.id, city: n.city, distanceKm: n.km });
  }
  return out;
}

export function dateParts(ms: number): PartialDate {
  const d = new Date(ms);
  return { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate() };
}

export function parseExifDate(v: unknown): number | null {
  const d = v instanceof Date ? v : null;
  const t = d?.getTime();
  return t !== undefined && Number.isFinite(t) && t > 0 && t < Date.now() + 864e5 ? t : null;
}
