import type { CountryRef, UserPlace, Visit } from "../types";

/**
 * Derived statistics. Nothing here is persisted: it is recomputed from places + visits so
 * deleting a visit always yields a consistent state (rules §10).
 *
 * Counting rules
 *  - Only visits with status "completed" and kind "visit" | "residence" count as historical.
 *  - "transit" (airport stopovers) never derives a country; "planned"/"cancelled" never count.
 *  - A city visit derives its country; a manual country mark counts the country only (no cities).
 *  - Number of visits to a city is the count of independent visit records.
 */
export interface Stats {
  countries: string[]; // iso2
  continents: string[];
  cities: string[]; // placeId
  capitals: string[]; // placeId or iso2 of capitals known
  totalVisits: number;
  visitsByPlace: Record<string, number>;
  visitsByCountry: Record<string, number>;
  futureTrips: number;
  favorites: number;
  wishlist: number;
  firstVisitYear: number | null;
  visitsByYear: Record<string, number>;
}

export const countsAsHistorical = (v: Visit): boolean =>
  v.status === "completed" && (v.kind === "visit" || v.kind === "residence");

export function computeStats(
  places: UserPlace[],
  visits: Visit[],
  countryByIso: Map<string, CountryRef>,
  isCapitalPlace: (p: UserPlace) => boolean = () => false,
): Stats {
  const placeById = new Map(places.map((p) => [p.id, p]));
  const countries = new Set<string>();
  const cities = new Set<string>();
  const capitals = new Set<string>();
  const visitsByPlace: Record<string, number> = {};
  const visitsByCountry: Record<string, number> = {};
  const visitsByYear: Record<string, number> = {};
  let total = 0;
  let firstYear: number | null = null;
  let future = 0;

  for (const p of places) if (p.manualVisited && p.countryIso2) countries.add(p.countryIso2);

  for (const v of visits) {
    const p = placeById.get(v.placeId);
    if (!p) continue; // orphan: ignore defensively
    if (v.status === "planned" && v.kind !== "transit") future++;
    if (!countsAsHistorical(v)) continue;
    total++;
    visitsByPlace[p.id] = (visitsByPlace[p.id] ?? 0) + 1;
    if (p.countryIso2) {
      countries.add(p.countryIso2);
      visitsByCountry[p.countryIso2] = (visitsByCountry[p.countryIso2] ?? 0) + 1;
    }
    if (p.kind === "city") {
      cities.add(p.id);
      if (isCapitalPlace(p)) capitals.add(p.id);
    }
    const y = v.start?.year ?? v.end?.year;
    if (y !== undefined) {
      visitsByYear[y] = (visitsByYear[y] ?? 0) + 1;
      firstYear = firstYear === null ? y : Math.min(firstYear, y);
    }
  }

  const continents = new Set<string>();
  for (const iso of countries) {
    const c = countryByIso.get(iso);
    if (c) continents.add(c.continent);
  }
  return {
    countries: [...countries].sort(),
    continents: [...continents].sort(),
    cities: [...cities],
    capitals: [...capitals],
    totalVisits: total,
    visitsByPlace,
    visitsByCountry,
    futureTrips: future,
    favorites: places.filter((p) => p.favorite).length,
    wishlist: places.filter((p) => p.wishlist).length,
    firstVisitYear: firstYear,
    visitsByYear,
  };
}

export type CountCriterion = "un195" | "un193" | "all";
/** Configurable denominator: 195 = 193 UN members + 2 observer states (Holy See, Palestine). */
export function countingUniverse(countries: CountryRef[], criterion: CountCriterion): CountryRef[] {
  if (criterion === "all") return countries;
  const un = countries.filter((c) => c.unMember);
  if (criterion === "un193") return un;
  const observers = countries.filter((c) => c.iso2 === "VA" || c.iso2 === "PS");
  return [...un, ...observers];
}

export function progress(visitedIso: string[], universe: CountryRef[]) {
  const set = new Set(universe.map((c) => c.iso2));
  const counted = visitedIso.filter((i) => set.has(i)).length;
  const outside = visitedIso.length - counted;
  return { counted, total: universe.length, outside, pct: universe.length ? counted / universe.length : 0 };
}

/** Effective display state of a place; states are NOT mutually exclusive (rules §10). */
export interface PlaceStates {
  visited: boolean;
  residenceCurrent: boolean;
  residenceFormer: boolean;
  planned: boolean;
  wishlist: boolean;
  transit: boolean;
  favorite: boolean;
}
export function placeStates(place: UserPlace, visits: Visit[]): PlaceStates {
  const mine = visits.filter((v) => v.placeId === place.id);
  const hist = mine.filter(countsAsHistorical);
  const residences = hist.filter((v) => v.kind === "residence");
  return {
    visited: place.manualVisited || hist.length > 0,
    residenceCurrent: residences.some((v) => v.end === null),
    residenceFormer: residences.some((v) => v.end !== null),
    planned: mine.some((v) => v.status === "planned" && v.kind !== "transit"),
    wishlist: place.wishlist,
    transit: mine.some((v) => v.kind === "transit" && v.status === "completed"),
    favorite: place.favorite,
  };
}

export type StateKey = keyof PlaceStates;
export const DEFAULT_PRIORITY: StateKey[] = ["residenceCurrent", "residenceFormer", "visited", "planned", "wishlist", "transit", "favorite"];
/** Single display state according to configurable priority (visual only; does not alter data). */
export function primaryState(s: PlaceStates, priority: readonly StateKey[] = DEFAULT_PRIORITY): StateKey | null {
  return priority.find((k) => s[k]) ?? null;
}

/**
 * Country-level display state for the choropleth. A country is "visited" when any completed
 * visit/residence happened in it or it was marked manually (transit never counts); "planned" when
 * a future trip exists; "wishlist" when the country itself is wishlisted.
 */
export function countryDisplayStates(
  places: UserPlace[],
  visits: Visit[],
  priority: StateKey[] = DEFAULT_PRIORITY,
): Record<string, StateKey> {
  return aggregateCountryColors(places, (place) => placeStates(place, visits), priority);
}

/** Use the highest-priority matching state across all relevant places in a country. */
export function aggregateCountryColors(
  places: readonly UserPlace[],
  statesFor: (place: UserPlace) => PlaceStates,
  priority: readonly StateKey[],
  includeLocalStates = false,
): Record<string, StateKey> {
  const out: Record<string, StateKey> = {};
  for (const p of places) {
    if (!p.countryIso2) continue;
    const s = statesFor(p);
    const candidate = priority.find((key) => s[key] && (includeLocalStates
      || (key !== "transit" && ((key !== "wishlist" && key !== "favorite") || p.kind === "country"))));
    const current = out[p.countryIso2];
    if (candidate && (!current || priority.indexOf(candidate) < priority.indexOf(current))) out[p.countryIso2] = candidate;
  }
  return out;
}
