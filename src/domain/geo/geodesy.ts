const R = 6371008.8; // mean Earth radius, metres (IUGG)
const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;

export type LngLat = [lng: number, lat: number];

export function isValidLngLat(lng: number, lat: number): boolean {
  return Number.isFinite(lng) && Number.isFinite(lat) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}

/** Haversine great-circle distance in kilometres. O(1). */
export function haversineKm(a: LngLat, b: LngLat): number {
  const dLat = rad(b[1] - a[1]);
  const dLng = rad(b[0] - a[0]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[1])) * Math.cos(rad(b[1])) * Math.sin(dLng / 2) ** 2;
  return (2 * R * Math.asin(Math.min(1, Math.sqrt(h)))) / 1000;
}

/**
 * Great-circle interpolation (slerp). Returns `steps + 1` points. The output longitudes
 * are unwrapped to be continuous (may exceed ±180) so that a polyline crossing the
 * antimeridian is drawn the short way; use `splitAtAntimeridian` for renderers that need
 * valid ±180 coordinates. O(steps).
 */
export function greatCircle(a: LngLat, b: LngLat, steps = 64): LngLat[] {
  const φ1 = rad(a[1]), λ1 = rad(a[0]), φ2 = rad(b[1]), λ2 = rad(b[0]);
  const d = 2 * Math.asin(Math.sqrt(Math.sin((φ2 - φ1) / 2) ** 2 + Math.cos(φ1) * Math.cos(φ2) * Math.sin((λ2 - λ1) / 2) ** 2));
  if (d === 0 || !Number.isFinite(d)) return [a, b];
  const pts: LngLat[] = [];
  let prevLng = a[0];
  for (let i = 0; i <= steps; i++) {
    const f = i / steps;
    const A = Math.sin((1 - f) * d) / Math.sin(d);
    const B = Math.sin(f * d) / Math.sin(d);
    const x = A * Math.cos(φ1) * Math.cos(λ1) + B * Math.cos(φ2) * Math.cos(λ2);
    const y = A * Math.cos(φ1) * Math.sin(λ1) + B * Math.cos(φ2) * Math.sin(λ2);
    const z = A * Math.sin(φ1) + B * Math.sin(φ2);
    const lat = deg(Math.atan2(z, Math.sqrt(x * x + y * y)));
    let lng = deg(Math.atan2(y, x));
    while (lng - prevLng > 180) lng -= 360;
    while (lng - prevLng < -180) lng += 360;
    prevLng = lng;
    pts.push([lng, lat]);
  }
  return pts;
}

/** Split an unwrapped polyline into segments whose coordinates are within [-180, 180]. */
export function splitAtAntimeridian(line: LngLat[]): LngLat[][] {
  const out: LngLat[][] = [];
  let cur: LngLat[] = [];
  for (let i = 0; i < line.length; i++) {
    const [lng, lat] = line[i];
    const norm = ((((lng + 180) % 360) + 360) % 360) - 180;
    if (i > 0) {
      const prev = cur[cur.length - 1];
      if (Math.abs(norm - prev[0]) > 180) {
        const edge = prev[0] > 0 ? 180 : -180;
        // distance travelled to the edge vs total, measured on the unwrapped axis
        const span = Math.abs(norm - prev[0] + (prev[0] > 0 ? 360 : -360));
        const t = span === 0 ? 0 : Math.abs(edge - prev[0]) / span;
        const latC = prev[1] + (lat - prev[1]) * t;
        cur.push([edge, latC]);
        out.push(cur);
        cur = [[-edge, latC]];
      }
    }
    cur.push([norm, lat]);
  }
  if (cur.length) out.push(cur);
  return out;
}

export function pathLengthKm(path: LngLat[]): number {
  let t = 0;
  for (let i = 1; i < path.length; i++) t += haversineKm(path[i - 1], path[i]);
  return t;
}

export function kmToMiles(km: number): number {
  return km * 0.621371192;
}

export interface BBox { west: number; south: number; east: number; north: number }
export function inBBox(p: LngLat, b: BBox): boolean {
  const inLat = p[1] >= b.south && p[1] <= b.north;
  const inLng = b.west <= b.east ? p[0] >= b.west && p[0] <= b.east : p[0] >= b.west || p[0] <= b.east; // wraps antimeridian
  return inLat && inLng;
}
