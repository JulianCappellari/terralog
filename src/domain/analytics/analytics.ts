import type { CountryRef, UserPlace, Visit } from "../types";
import { countsAsHistorical } from "../rules/stats";

export type Season = "winter" | "spring" | "summer" | "autumn";
const NORTH: Season[] = ["winter", "winter", "spring", "spring", "spring", "summer", "summer", "summer", "autumn", "autumn", "autumn", "winter"];
const FLIP: Record<Season, Season> = { winter: "summer", summer: "winter", spring: "autumn", autumn: "spring" };

const hist = (visits: Visit[]) => visits.filter(countsAsHistorical);
const yearOf = (v: Visit) => v.start?.year ?? v.end?.year ?? null;

export function latitudeOf(p: UserPlace, countries: Map<string, CountryRef>): number | null {
  if (p.lat !== null) return p.lat;
  const c = p.countryIso2 ? countries.get(p.countryIso2) : undefined;
  return c ? c.centroid[1] : null;
}

/** Season by visit START month and hemisphere (southern flips). Visits without month or latitude are skipped, never guessed. */
export function seasonDistribution(places: UserPlace[], visits: Visit[], countries: Map<string, CountryRef>): Record<Season, number> & { skipped: number } {
  const byId = new Map(places.map((p) => [p.id, p]));
  const out = { winter: 0, spring: 0, summer: 0, autumn: 0, skipped: 0 };
  for (const v of hist(visits)) {
    const p = byId.get(v.placeId);
    const lat = p ? latitudeOf(p, countries) : null;
    if (!v.start?.month || lat === null) { out.skipped++; continue; }
    const s = NORTH[v.start.month - 1];
    out[lat < 0 ? FLIP[s] : s]++;
  }
  return out;
}

export function monthActivity(visits: Visit[]): number[] {
  const m = Array<number>(12).fill(0);
  for (const v of hist(visits)) if (v.start?.month) m[v.start.month - 1]++;
  return m;
}

/** Distinct countries known by the end of each year (by first visit year). Manual-only countries have no year → excluded. */
export function cumulativeCountries(places: UserPlace[], visits: Visit[]): Array<{ year: number; total: number }> {
  const byId = new Map(places.map((p) => [p.id, p]));
  const first = new Map<string, number>();
  for (const v of hist(visits)) {
    const iso = byId.get(v.placeId)?.countryIso2; const y = yearOf(v);
    if (!iso || y === null) continue;
    first.set(iso, Math.min(first.get(iso) ?? Infinity, y));
  }
  const perYear = new Map<number, number>();
  for (const y of first.values()) perYear.set(y, (perYear.get(y) ?? 0) + 1);
  let acc = 0;
  return [...perYear.entries()].sort(([a], [b]) => a - b).map(([year, n]) => ({ year, total: (acc += n) }));
}

export function rankings(places: UserPlace[], visits: Visit[], topN = 5) {
  const byId = new Map(places.map((p) => [p.id, p]));
  const countries = new Map<string, number>(), cities = new Map<string, { name: string; n: number }>();
  for (const v of hist(visits)) {
    const p = byId.get(v.placeId); if (!p) continue;
    if (p.countryIso2) countries.set(p.countryIso2, (countries.get(p.countryIso2) ?? 0) + 1);
    if (p.kind === "city") cities.set(p.id, { name: p.name, n: (cities.get(p.id)?.n ?? 0) + 1 });
  }
  const top = <T,>(arr: Array<[T, number]>) => arr.sort((a, b) => b[1] - a[1]).slice(0, topN);
  return { countries: top([...countries.entries()]), cities: top([...cities.values()].map((c) => [c.name, c.n] as [string, number])) };
}

export interface PeriodSummary { year: number; visits: number; countries: number; cities: number }
export function periodSummary(places: UserPlace[], visits: Visit[], year: number): PeriodSummary {
  const byId = new Map(places.map((p) => [p.id, p]));
  const c = new Set<string>(), ci = new Set<string>();
  let n = 0;
  for (const v of hist(visits)) {
    if (yearOf(v) !== year) continue;
    n++;
    const p = byId.get(v.placeId);
    if (p?.countryIso2) c.add(p.countryIso2);
    if (p?.kind === "city") ci.add(p.id);
  }
  return { year, visits: n, countries: c.size, cities: ci.size };
}

export const yearsWithData = (visits: Visit[]): number[] => [...new Set(hist(visits).map(yearOf).filter((y): y is number => y !== null))].sort((a, b) => a - b);

/** Average length in days over visits with complete dates only; null when there is no such visit. */
export function averageDuration(visits: Visit[]): { days: number; sample: number } | null {
  const ds: number[] = [];
  for (const v of hist(visits)) {
    if (v.kind !== "visit" || !v.start?.month || !v.start.day || !v.end?.month || !v.end.day) continue;
    const d = Math.round((Date.UTC(v.end.year, v.end.month - 1, v.end.day) - Date.UTC(v.start.year, v.start.month - 1, v.start.day)) / 864e5) + 1;
    if (d >= 1) ds.push(d);
  }
  return ds.length ? { days: ds.reduce((a, b) => a + b, 0) / ds.length, sample: ds.length } : null;
}

/** Transport distribution by number of legs of finished trips (estimated routes; unknown kept explicit). */
export function transportDistribution(trips: Array<{ status: string; stops: Array<{ transport: string }> }>): Record<string, number> {
  const out: Record<string, number> = {};
  for (const t of trips) {
    if (t.status !== "finished") continue;
    t.stops.slice(1).forEach((s) => { out[s.transport] = (out[s.transport] ?? 0) + 1; });
  }
  return out;
}
