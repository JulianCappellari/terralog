import { partialDateSchema, type PartialDate, type UserPlace, type Visit } from "../types";
import type { Trip } from "../trips/trips";
import type { LngLat } from "../geo/geodesy";
import { assertDateOrder } from "../rules/commands";

// ---------- helpers ----------
export const fmtDate = (d: PartialDate | null): string =>
  d ? [String(d.year).padStart(4, "0"), d.month && String(d.month).padStart(2, "0"), d.day && String(d.day).padStart(2, "0")].filter(Boolean).join("-") : "";

export function parseDate(s: string): PartialDate | null | undefined {
  const t = s.trim();
  if (!t) return null;
  const m = /^(\d{4})(?:-(\d{1,2})(?:-(\d{1,2}))?)?$/.exec(t);
  if (!m) return undefined; // invalid
  const year = +m[1], month = m[2] ? +m[2] : undefined, day = m[3] ? +m[3] : undefined;
  const d: PartialDate = { year };
  if (month !== undefined) d.month = month;
  if (day !== undefined) d.day = day;
  return partialDateSchema.safeParse(d).success ? d : undefined;
}

export const xml = (s: string) => s.replace(/[<>&"']/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[c]!).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");

// ---------- CSV (RFC 4180) ----------
export const CSV_HEADER = ["place", "kind", "country_iso2", "lat", "lng", "visit_kind", "status", "start", "end", "rating", "notes"] as const;

/** Cells starting with = + - @ are prefixed with ' so spreadsheets never evaluate them as formulas. */
const safe = (v: string) => (/^[=+\-@\t\r]/.test(v) ? `'${v}` : v);
const unescapeCell = (v: string) => v.replace(/^'(?=[=+\-@\t\r])/, "");
const cell = (v: string) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export function toCSV(places: UserPlace[], visits: Visit[]): string {
  const byId = new Map(places.map((p) => [p.id, p]));
  const rows: string[][] = [[...CSV_HEADER]];
  for (const v of visits) {
    const p = byId.get(v.placeId);
    if (!p) continue;
    rows.push([safe(p.name), p.kind, safe(p.countryIso2 ?? ""), p.lat === null ? "" : String(p.lat), p.lng === null ? "" : String(p.lng), v.kind, v.status, fmtDate(v.start), fmtDate(v.end), v.rating ? String(v.rating) : "", safe(v.notes)]);
  }
  return rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

export function parseCSV(text: string): string[][] {
  const rows: string[][] = []; let row: string[] = [], cur = "", q = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) { if (c === '"') { if (src[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true;
    else if (c === ",") { row.push(cur); cur = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && src[i + 1] === "\n") i++; row.push(cur); cur = ""; if (row.some((x) => x !== "")) rows.push(row); row = []; }
    else cur += c;
  }
  row.push(cur); if (row.some((x) => x !== "")) rows.push(row);
  return rows;
}

// ---------- CSV import (pure planning; resolution of place names is injected) ----------
export interface ImportRow { line: number; place: string; countryIso2: string | null; /** explicit coordinates (both or none): lets a place that is not in the bundled city list be created, never guessed */ coords: { lat: number; lng: number } | null; placeKind: UserPlace["kind"] | null; visitKind: Visit["kind"]; status: Visit["status"]; start: PartialDate | null; end: PartialDate | null; rating: number | null; notes: string }
export interface ImportError { line: number; reason: "columns" | "name" | "date" | "dateOrder" | "kind" | "status" | "rating" | "coords" | "unresolved" }
export interface ImportPlan { rows: ImportRow[]; errors: ImportError[] }
const KINDS = ["visit", "residence", "transit", "planned"], STATUSES = ["completed", "planned", "cancelled"];
export const MAX_IMPORT_ROWS = 5000;

export function planImport(text: string): ImportPlan {
  const table = parseCSV(text);
  const out: ImportPlan = { rows: [], errors: [] };
  if (table.length === 0) return out;
  const head = table[0].map((h) => h.trim().toLowerCase());
  const col = (n: string) => head.indexOf(n);
  if (col("place") < 0) { out.errors.push({ line: 1, reason: "columns" }); return out; }
  const get = (r: string[], n: string) => (col(n) >= 0 ? (r[col(n)] ?? "").trim() : "");
  for (let i = 1; i < Math.min(table.length, MAX_IMPORT_ROWS + 1); i++) {
    const r = table[i], line = i + 1;
    const place = unescapeCell(get(r, "place"));
    if (!place || place.length > 200) { out.errors.push({ line, reason: "name" }); continue; }
    const start = parseDate(get(r, "start")), end = parseDate(get(r, "end"));
    if (start === undefined || end === undefined) { out.errors.push({ line, reason: "date" }); continue; }
    try { assertDateOrder(start, end); } catch { out.errors.push({ line, reason: "dateOrder" }); continue; }
    const vk = get(r, "visit_kind") || "visit", st = get(r, "status") || "completed";
    if (!KINDS.includes(vk)) { out.errors.push({ line, reason: "kind" }); continue; }
    if (!STATUSES.includes(st)) { out.errors.push({ line, reason: "status" }); continue; }
    const rt = get(r, "rating"); const rating = rt ? Number(rt) : null;
    if (rating !== null && (!Number.isInteger(rating) || rating < 1 || rating > 5)) { out.errors.push({ line, reason: "rating" }); continue; }
    const iso = get(r, "country_iso2").toUpperCase();
    const la = unescapeCell(get(r, "lat")), ln = unescapeCell(get(r, "lng"));
    let coords: ImportRow["coords"] = null;
    if (la || ln) {
      const lat = Number(la.replace(",", ".")), lng = Number(ln.replace(",", "."));
      if (!la || !ln || !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) { out.errors.push({ line, reason: "coords" }); continue; }
      coords = { lat, lng };
    }
    const kind = get(r, "kind").toLowerCase();
    const placeKind = kind === "country" || kind === "city" || kind === "custom" ? kind : null;
    out.rows.push({ line, place, coords, placeKind, countryIso2: /^[A-Z]{2}$/.test(iso) ? iso : null, visitKind: vk as Visit["kind"], status: st as Visit["status"], start, end, rating, notes: unescapeCell(get(r, "notes")).slice(0, 5000) });
  }
  return out;
}

// ---------- GeoJSON / GPX / KML exports ----------
export function toGeoJSON(places: UserPlace[], visits: Visit[]) {
  return {
    type: "FeatureCollection" as const,
    features: places.filter((p) => p.lat !== null && p.lng !== null).map((p) => ({
      type: "Feature" as const,
      geometry: { type: "Point" as const, coordinates: [p.lng!, p.lat!] },
      properties: { name: p.name, kind: p.kind, countryIso2: p.countryIso2, favorite: p.favorite, wishlist: p.wishlist, visits: visits.filter((v) => v.placeId === p.id).map((v) => ({ kind: v.kind, status: v.status, start: fmtDate(v.start), end: fmtDate(v.end), rating: v.rating })) },
    })),
  };
}

interface TripPt { name: string; at: LngLat }
function tripPoints(trip: Trip, placeById: Map<string, UserPlace>): TripPt[] {
  return trip.stops.flatMap((s) => { const p = placeById.get(s.placeId); return p && p.lat !== null && p.lng !== null ? [{ name: p.name, at: [p.lng, p.lat] as LngLat }] : []; });
}

/** Stops only (waypoints + a straight route through them). Routes between stops are estimates and are NOT exported as tracks. */
export function tripToGPX(trip: Trip, places: UserPlace[]): string {
  const pts = tripPoints(trip, new Map(places.map((p) => [p.id, p])));
  const wpt = pts.map((p) => `  <wpt lat="${p.at[1]}" lon="${p.at[0]}"><name>${xml(p.name)}</name></wpt>`).join("\n");
  const rte = pts.map((p) => `    <rtept lat="${p.at[1]}" lon="${p.at[0]}"><name>${xml(p.name)}</name></rtept>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="TERRALOG" xmlns="http://www.topografix.com/GPX/1/1">\n  <metadata><name>${xml(trip.name)}</name></metadata>\n${wpt}\n  <rte>\n    <name>${xml(trip.name)}</name>\n${rte}\n  </rte>\n</gpx>\n`;
}

export function tripToKML(trip: Trip, places: UserPlace[]): string {
  const pts = tripPoints(trip, new Map(places.map((p) => [p.id, p])));
  const pm = pts.map((p) => `    <Placemark><name>${xml(p.name)}</name><Point><coordinates>${p.at[0]},${p.at[1]},0</coordinates></Point></Placemark>`).join("\n");
  const line = pts.length > 1 ? `    <Placemark><name>${xml(trip.name)}</name><LineString><tessellate>1</tessellate><coordinates>${pts.map((p) => `${p.at[0]},${p.at[1]},0`).join(" ")}</coordinates></LineString></Placemark>\n` : "";
  return `<?xml version="1.0" encoding="UTF-8"?>\n<kml xmlns="http://www.opengis.net/kml/2.2">\n  <Document>\n    <name>${xml(trip.name)}</name>\n${pm}\n${line}  </Document>\n</kml>\n`;
}
