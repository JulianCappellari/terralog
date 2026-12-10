/** Lowercase, strip diacritics and punctuation so "São Paulo" ~ "sao paulo". */
export function normalize(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^\p{L}\p{N}\s,.\-+]/gu, " ").replace(/\s+/g, " ").trim();
}

/** Parses "41.38, 2.17" or "41.38 2.17" (lat,lng). Returns null when not coordinates or out of range. */
export function parseCoordinates(q: string): { lat: number; lng: number } | null {
  const m = q.trim().match(/^(-?\d{1,3}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}
