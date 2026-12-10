import type { CountryRef, PartialDate, UserPlace, Visit } from "../types";
import { computeStats, countsAsHistorical } from "../rules/stats";
import { legsOf, totalEstimatedKm, type Trip } from "../trips/trips";
import type { LngLat } from "../geo/geodesy";

export type Metric = "countries" | "continents" | "cities" | "capitals" | "visits" | "travelDays" | "tripsFinished" | "estimatedKm";
export type Category = "world" | "continental" | "capitals" | "cities" | "frequency" | "distance" | "milestones";

export interface AchievementDef { id: string; category: Category; metric: Metric; threshold: number }

/** Declarative: add an entry to add an achievement. Values are always recomputed from real data (never stored). */
export const ACHIEVEMENTS: AchievementDef[] = [
  { id: "countries-1", category: "world", metric: "countries", threshold: 1 },
  { id: "countries-10", category: "world", metric: "countries", threshold: 10 },
  { id: "countries-25", category: "world", metric: "countries", threshold: 25 },
  { id: "countries-50", category: "world", metric: "countries", threshold: 50 },
  { id: "continents-2", category: "continental", metric: "continents", threshold: 2 },
  { id: "continents-3", category: "continental", metric: "continents", threshold: 3 },
  { id: "continents-6", category: "continental", metric: "continents", threshold: 6 },
  { id: "capitals-5", category: "capitals", metric: "capitals", threshold: 5 },
  { id: "capitals-20", category: "capitals", metric: "capitals", threshold: 20 },
  { id: "cities-10", category: "cities", metric: "cities", threshold: 10 },
  { id: "cities-50", category: "cities", metric: "cities", threshold: 50 },
  { id: "visits-10", category: "frequency", metric: "visits", threshold: 10 },
  { id: "trips-5", category: "frequency", metric: "tripsFinished", threshold: 5 },
  { id: "days-100", category: "milestones", metric: "travelDays", threshold: 100 },
  { id: "km-40000", category: "distance", metric: "estimatedKm", threshold: 40000 },
];

const isFull = (d: PartialDate | null): d is Required<PartialDate> => !!d && d.month !== undefined && d.day !== undefined;
const ms = (d: Required<PartialDate>) => Date.UTC(d.year, d.month - 1, d.day);

/** Days only from visits with COMPLETE start and end dates; partial dates are never guessed. */
export function travelDays(visits: Visit[]): number {
  let total = 0;
  for (const v of visits) {
    if (!countsAsHistorical(v) || v.kind !== "visit" || !isFull(v.start) || !isFull(v.end)) continue;
    const days = Math.round((ms(v.end) - ms(v.start)) / 864e5) + 1;
    if (days >= 1) total += days;
  }
  return total;
}

export function computeMetrics(
  places: UserPlace[], visits: Visit[], trips: Trip[], countries: Map<string, CountryRef>,
  isCapital: (p: UserPlace) => boolean, coordsOf: (placeId: string) => LngLat | null,
): Record<Metric, number> {
  const s = computeStats(places, visits, countries, isCapital);
  const finished = trips.filter((t) => t.status === "finished");
  return {
    countries: s.countries.length, continents: s.continents.length, cities: s.cities.length, capitals: s.capitals.length,
    visits: s.totalVisits, travelDays: travelDays(visits), tripsFinished: finished.length,
    estimatedKm: Math.round(finished.reduce((a, t) => a + totalEstimatedKm(legsOf(t, coordsOf)), 0)),
  };
}

export interface AchievementResult { def: AchievementDef; value: number; progress: number; unlocked: boolean }
export function evaluate(metrics: Record<Metric, number>, defs: AchievementDef[] = ACHIEVEMENTS): AchievementResult[] {
  return defs.map((def) => {
    const value = metrics[def.metric];
    return { def, value, progress: Math.min(1, value / def.threshold), unlocked: value >= def.threshold };
  });
}
