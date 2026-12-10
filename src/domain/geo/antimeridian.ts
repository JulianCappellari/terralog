/**
 * Antimeridian repair for GeoJSON polygons.
 *
 * Some Natural Earth rings (Russia, Fiji) join the two sides of ±180° with a single edge, which a renderer draws
 * as a polygon spanning the whole world. We unwrap such rings into continuous longitudes and clip them at the
 * ±180° meridians, shifting the overflow back into range. Rings that encircle a pole (Antarctica) are left alone.
 */
type Pt = [number, number];
type Ring = Pt[];
export type Poly = Ring[];

/** Fit the shortest longitude span by excluding the largest gap around the globe. */
export function pointBounds(points: Pt[]): [Pt, Pt] | null {
  if (!points.length) return null;
  const longitudes = points.map(([lng]) => ((lng % 360) + 360) % 360).sort((a, b) => a - b);
  let biggestGap = -1;
  let west = 0;
  let east = 0;
  for (let i = 0; i < longitudes.length; i++) {
    const before = longitudes[i];
    const after = longitudes[(i + 1) % longitudes.length] + (i === longitudes.length - 1 ? 360 : 0);
    if (after - before <= biggestGap) continue;
    biggestGap = after - before;
    west = after >= 180 ? after - 360 : after;
    if (west >= 180) west -= 360;
    east = west + 360 - biggestGap;
  }
  let south = 90;
  let north = -90;
  for (const [, lat] of points) {
    south = Math.min(south, lat);
    north = Math.max(north, lat);
  }
  return [[west, south], [east, north]];
}

const POLE_LAT = 85;

function unwrap(ring: Ring): Ring | null {
  const out: Ring = [[ring[0][0], ring[0][1]]];
  let sawJump = false;
  for (let i = 1; i < ring.length; i++) {
    const prev = out[i - 1][0];
    let lng = ring[i][0];
    while (lng - prev > 180) { lng -= 360; sawJump = true; }
    while (lng - prev < -180) { lng += 360; sawJump = true; }
    out.push([lng, ring[i][1]]);
  }
  if (!sawJump) return null;
  // a ring that does not close after unwrapping winds around a pole: not repairable by clipping
  if (Math.abs(out[out.length - 1][0] - out[0][0]) > 1e-6) return null;
  if (out.some((p) => Math.abs(p[1]) > POLE_LAT)) return null;
  return out;
}

/** Sutherland–Hodgman against the vertical line x = at. keep "le" keeps x <= at, "ge" keeps x >= at. */
function clip(ring: Ring, at: number, keep: "le" | "ge"): Ring {
  const inside = (p: Pt) => (keep === "le" ? p[0] <= at : p[0] >= at);
  const cut = (a: Pt, b: Pt): Pt => [at, a[1] + ((b[1] - a[1]) * (at - a[0])) / (b[0] - a[0])];
  const pts = ring.slice(0, -1);
  const out: Ring = [];
  for (let i = 0; i < pts.length; i++) {
    const cur = pts[i], prev = pts[(i + pts.length - 1) % pts.length];
    if (inside(cur)) { if (!inside(prev)) out.push(cut(prev, cur)); out.push(cur); }
    else if (inside(prev)) out.push(cut(prev, cur));
  }
  if (out.length < 3) return [];
  out.push([out[0][0], out[0][1]]);
  return out;
}

const shift = (r: Ring, d: number): Ring => r.map(([x, y]) => [x + d, y]);
const valid = (r: Ring) => r.length >= 4;

export function repairPolygon(poly: Poly): Poly[] {
  const outer = unwrap(poly[0]);
  if (!outer) return [poly];
  const holes = poly.slice(1).map((h) => unwrap(h) ?? h);
  const parts: Poly[] = [];
  const emit = (rings: Ring[], offset: number) => {
    if (!valid(rings[0])) return;
    parts.push(rings.filter(valid).map((r) => shift(r, offset)));
  };
  const xs = outer.map((p) => p[0]);
  const min = Math.min(...xs), max = Math.max(...xs);
  const main = (r: Ring) => (max > 180 ? clip(r, 180, "le") : min < -180 ? clip(r, -180, "ge") : r);
  emit([main(outer), ...holes.map(main)], 0);
  if (max > 180) emit([clip(outer, 180, "ge"), ...holes.map((h) => clip(h, 180, "ge"))], -360);
  if (min < -180) emit([clip(outer, -180, "le"), ...holes.map((h) => clip(h, -180, "le"))], 360);
  return parts.length ? parts : [poly];
}

export interface Geom { type: string; coordinates: unknown }
const polysOf = (g: Geom): Poly[] => (g.type === "Polygon" ? [g.coordinates as Poly] : (g.coordinates as Poly[]));

export function repairGeometry(g: Geom): { type: "Polygon" | "MultiPolygon"; coordinates: unknown } {
  const polys = polysOf(g);
  const fixed = polys.flatMap(repairPolygon);
  return fixed.length === 1 && g.type === "Polygon" ? { type: "Polygon", coordinates: fixed[0] } : { type: "MultiPolygon", coordinates: fixed };
}

/** Largest longitude jump between consecutive vertices of any ring (diagnostic / test helper). */
export function maxLngJump(g: Geom): number {
  let m = 0;
  for (const p of polysOf(g)) for (const r of p) for (let i = 1; i < r.length; i++) m = Math.max(m, Math.abs(r[i][0] - r[i - 1][0]));
  return m;
}
