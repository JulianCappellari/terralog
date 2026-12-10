import type { Map as MLMap } from "maplibre-gl";
import { flagParts, type FlagPart } from "@/domain/geo/flagParts";
import type { Geom } from "@/domain/geo/antimeridian";

const LAT_LIMIT = 85.0511;
const clampLat = (v: number) => Math.max(-LAT_LIMIT, Math.min(LAT_LIMIT, v));
const mercY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (clampLat(lat) * Math.PI) / 360));

type Feat = { properties: { iso2?: string }; geometry: Geom };
let featuresP: Promise<Feat[]> | null = null;
const loadFeatures = () => (featuresP ??= fetch("/data/countries.geojson").then((r) => r.json()).then((j: { features: Feat[] }) => j.features));

let flagsP: Promise<Record<string, string>> | null = null;
const loadFlags = () => (flagsP ??= import("country-flag-icons/string/3x2").then((m) => m as unknown as Record<string, string>));

const imgCache = new Map<string, Promise<HTMLImageElement>>();
function flagImage(iso: string, svg: string): Promise<HTMLImageElement> {
  let p = imgCache.get(iso);
  if (!p) {
    p = new Promise((res, rej) => {
      const img = new Image();
      img.onload = () => res(img);
      img.onerror = () => rej(new Error("flag"));
      // intrinsic size so the 3:2 flag rasterizes crisply before being stretched over the country
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg.replace("<svg ", '<svg width="900" height="600" preserveAspectRatio="none" '));
    });
    imgCache.set(iso, p);
  }
  return p;
}

const canvasCache = new Map<string, HTMLCanvasElement>();
/** Draws the flag stretched over the landmass bounding box (mercator space) and clips it to the real outline. */
function renderPart(part: FlagPart, img: HTMLImageElement): HTMLCanvasElement {
  const cached = canvasCache.get(part.id);
  if (cached) return cached;
  const [w, s, e, n] = part.bbox;
  const x0 = (w * Math.PI) / 180, x1 = (e * Math.PI) / 180, y0 = mercY(s), y1 = mercY(n);
  const spanX = x1 - x0, spanY = y1 - y0;
  const k = 1024 / Math.max(spanX, spanY);
  const W = Math.max(64, Math.round(spanX * k)), H = Math.max(64, Math.round(spanY * k));
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d")!;
  ctx.beginPath();
  for (const ring of part.rings) {
    ring.forEach(([lng, lat], i) => {
      const px = ((((lng * Math.PI) / 180) - x0) / spanX) * W;
      const py = ((y1 - mercY(lat)) / spanY) * H;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.closePath();
  }
  ctx.clip("evenodd");
  ctx.drawImage(img, 0, 0, W, H);
  canvasCache.set(part.id, c);
  return c;
}

/** Keeps one image source + raster layer per landmass of every country in `isos`. Idempotent. */
export function createFlagPainter() {
  const added = new Map<string, string[]>(); // iso -> layer ids
  let gen = 0;
  const alive = (map: MLMap) => { try { return !!map.getStyle(); } catch { return false; } };

  return {
    /** Forget everything (the style was replaced, e.g. theme switch). */
    reset() { added.clear(); gen++; },
    async sync(map: MLMap, isos: ReadonlySet<string>, visible: boolean) {
      const my = ++gen;
      const want = visible ? isos : new Set<string>();
      if (!alive(map)) return;
      for (const [iso, ids] of [...added]) {
        if (want.has(iso)) continue;
        for (const id of ids) { if (map.getLayer(id)) map.removeLayer(id); if (map.getSource(id)) map.removeSource(id); }
        added.delete(iso);
      }
      const todo = [...want].filter((i) => !added.has(i));
      if (!todo.length) return;
      const [features, flags] = await Promise.all([loadFeatures(), loadFlags()]);
      if (my !== gen || !alive(map)) return;
      const parts = flagParts(features, new Set(todo));
      const before = map.getLayer("countries-line") ? "countries-line" : undefined;
      for (const iso of todo) {
        const svg = flags[iso];
        if (!svg) continue;
        let img: HTMLImageElement;
        try { img = await flagImage(iso, svg); } catch { continue; }
        if (my !== gen || !alive(map)) return;
        const ids: string[] = [];
        for (const part of parts.filter((p) => p.iso2 === iso)) {
          const [w, s, e, n] = part.bbox;
          const id = `flag-${part.id}`;
          if (map.getSource(id)) continue;
          map.addSource(id, { type: "canvas", canvas: renderPart(part, img), animate: false, coordinates: [[w, clampLat(n)], [e, clampLat(n)], [e, clampLat(s)], [w, clampLat(s)]] });
          map.addLayer({ id, type: "raster", source: id, paint: { "raster-opacity": 0.95, "raster-fade-duration": 0 } }, before);
          ids.push(id);
        }
        added.set(iso, ids);
      }
    },
  };
}
