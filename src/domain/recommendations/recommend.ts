import type { UserPlace } from "../types";
import { wishOf } from "../wishlist/wishlist";
import { haversineKm, type LngLat } from "../geo/geodesy";

export interface Preferences {
  availableDays: number | null;
  maxBudget: number | null;
  currency: string | null;
  month: number | null; // 1-12
  interests: string[];
  origin: LngLat | null; // e.g. current residence; null → proximity ignored
}

export interface Weights { priority: number; proximity: number; budget: number; duration: number; season: number; interests: number; novelty: number }
export const DEFAULT_WEIGHTS: Weights = { priority: 3, proximity: 1, budget: 2, duration: 2, season: 2, interests: 2, novelty: 1 };

export type Factor = keyof Weights;
export interface FactorScore { factor: Factor; score: number | null; note: string }
export interface Recommendation { place: UserPlace; total: number; factors: FactorScore[] }

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

/**
 * Weighted multi-criteria score in [0,1]. A factor with no data on either side is `null` (excluded from the weighted
 * average and flagged "no data") — missing information is never treated as a match or a mismatch. Deterministic;
 * ties break by priority, then name. O(n·k).
 */
export function recommend(
  wishlist: UserPlace[], prefs: Preferences, coordsOf: (p: UserPlace) => LngLat | null,
  visitedCountries: Set<string>, weights: Weights = DEFAULT_WEIGHTS, locale = "es",
): Recommendation[] {
  const items = wishlist.filter((p) => p.wishlist);
  const dist = new Map<string, number>();
  if (prefs.origin) for (const p of items) { const c = coordsOf(p); if (c) dist.set(p.id, haversineKm(prefs.origin, c)); }
  const maxD = Math.max(1, ...dist.values());
  const wantedInterests = new Set(prefs.interests.map(norm).filter(Boolean));

  return items.map((p) => {
    const w = wishOf(p);
    const f: FactorScore[] = [];
    f.push({ factor: "priority", score: (w.priority - 1) / 2, note: `prio:${w.priority}` });
    const d = dist.get(p.id);
    f.push(d === undefined ? { factor: "proximity", score: null, note: "nodata" } : { factor: "proximity", score: 1 - d / maxD, note: `km:${Math.round(d)}` });
    f.push(prefs.maxBudget === null || w.budget === null || !w.currency || prefs.currency !== w.currency
      ? { factor: "budget", score: null, note: "nodata" }
      : { factor: "budget", score: w.budget <= prefs.maxBudget ? 1 : Math.max(0, 1 - (w.budget - prefs.maxBudget) / prefs.maxBudget), note: w.budget <= prefs.maxBudget ? "fits" : "over" });
    f.push(prefs.availableDays === null || w.durationDays === null
      ? { factor: "duration", score: null, note: "nodata" }
      : { factor: "duration", score: w.durationDays <= prefs.availableDays ? 1 : Math.max(0, 1 - (w.durationDays - prefs.availableDays) / prefs.availableDays), note: w.durationDays <= prefs.availableDays ? "fits" : "over" });
    f.push(prefs.month === null || w.season.length === 0
      ? { factor: "season", score: null, note: "nodata" }
      : { factor: "season", score: w.season.includes(prefs.month) ? 1 : 0, note: w.season.includes(prefs.month) ? "in" : "out" });
    const mine = w.interests.map(norm);
    if (wantedInterests.size === 0 || mine.length === 0) f.push({ factor: "interests", score: null, note: "nodata" });
    else {
      const inter = mine.filter((i) => wantedInterests.has(i)).length;
      f.push({ factor: "interests", score: inter / new Set([...mine, ...wantedInterests]).size, note: `match:${inter}` });
    }
    f.push({ factor: "novelty", score: p.countryIso2 && visitedCountries.has(p.countryIso2) ? 0 : 1, note: p.countryIso2 && visitedCountries.has(p.countryIso2) ? "known" : "new" });

    let num = 0, den = 0;
    for (const x of f) if (x.score !== null) { num += x.score * weights[x.factor]; den += weights[x.factor]; }
    return { place: p, total: den ? num / den : 0, factors: f };
  }).sort((a, b) => b.total - a.total || wishOf(b.place).priority - wishOf(a.place).priority || a.place.name.localeCompare(b.place.name, locale));
}
