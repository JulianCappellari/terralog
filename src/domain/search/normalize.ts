/** Lowercase, strip diacritics and punctuation so "São Paulo" ~ "sao paulo". */
export function normalize(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}\s,.\-+]/gu, " ").replace(/\s+/g, " ").trim();
}

const NUM = String.raw`\d{1,3}(?:[.,]\d+)?`;
const toNum = (x: string) => Number(x.replace(",", "."));
const inRange = (lat: number, lng: number) => Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180;

/**
 * Parses coordinates typed by people. Accepted (lat first):
 *  "41.38, 2.17" · "41.38 2.17" · "41,38 2,17" · "41,38; 2,17" · "41.38°N 2.17°E" · "34.6 S, 58.4 W" (O/W = west).
 * A bare comma-separated pair is read with '.' as decimal separator. Returns null when not coordinates or out of range.
 */
export function parseCoordinates(q: string): { lat: number; lng: number } | null {
  const t = q.trim().replace(/°/g, " ").replace(/\s+/g, " ");
  const hemi = t.match(new RegExp(`^(${NUM})\\s*([NSns])[\\s,;]*(${NUM})\\s*([EWOewo])$`));
  if (hemi) {
    const lat = toNum(hemi[1]) * (/s/i.test(hemi[2]) ? -1 : 1);
    const lng = toNum(hemi[3]) * (/[wo]/i.test(hemi[4]) ? -1 : 1);
    return inRange(lat, lng) ? { lat, lng } : null;
  }
  const S = String.raw`-?\d{1,3}(?:\.\d+)?`, SC = String.raw`-?\d{1,3}(?:[.,]\d+)?`;
  const m = t.match(new RegExp(`^(${S})\\s*,\\s*(${S})$`)) ?? t.match(new RegExp(`^(${SC})\\s*;\\s*(${SC})$`)) ?? t.match(new RegExp(`^(${SC})\\s+(${SC})$`));
  if (!m) return null;
  const lat = toNum(m[1]), lng = toNum(m[2]);
  return inRange(lat, lng) ? { lat, lng } : null;
}
