import type { Geom } from "./antimeridian";

export interface FlagPart {
  id: string; // `${iso2}:${index}`
  iso2: string;
  bbox: [west: number, south: number, east: number, north: number];
  rings: number[][][]; // outer ring first, then holes
}

const MAX_PARTS = 24; // per country; the rest (tiny islands) keep the plain state colour
const MIN_SPAN = 0.6; // degrees: smaller islands are not worth a texture

function bboxOf(ring: number[][]): [number, number, number, number] {
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (const [x, y] of ring) { if (x < w) w = x; if (x > e) e = x; if (y < s) s = y; if (y > n) n = y; }
  return [w, s, e, n];
}

/**
 * Splits countries into the landmasses that get a flag texture. Each landmass maps the whole flag onto its own
 * bounding box, so the flag takes the country's shape. Pure and deterministic: unit-testable without a canvas.
 */
export function flagParts(features: Array<{ properties: { iso2?: string }; geometry: Geom }>, isos: ReadonlySet<string>): FlagPart[] {
  const out: FlagPart[] = [];
  for (const f of features) {
    const iso2 = f.properties.iso2;
    if (!iso2 || !isos.has(iso2)) continue;
    const c = f.geometry.coordinates as number[][][] | number[][][][];
    const polys = (f.geometry.type === "Polygon" ? [c] : f.geometry.type === "MultiPolygon" ? c : []) as number[][][][];
    const parts = polys
      .map((rings) => ({ rings, bbox: bboxOf(rings[0] ?? []) }))
      .filter((p) => p.rings.length > 0 && p.bbox[2] - p.bbox[0] >= MIN_SPAN && p.bbox[3] - p.bbox[1] >= MIN_SPAN * 0.5)
      .sort((a, b) => (b.bbox[2] - b.bbox[0]) * (b.bbox[3] - b.bbox[1]) - (a.bbox[2] - a.bbox[0]) * (a.bbox[3] - a.bbox[1]))
      .slice(0, MAX_PARTS);
    parts.forEach((p, i) => out.push({ id: `${iso2}:${i}`, iso2, bbox: p.bbox, rings: p.rings }));
  }
  return out;
}
