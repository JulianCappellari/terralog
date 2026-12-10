import Fuse from "fuse.js";
import type { CityRef, CountryRef } from "../types";
import { normalize, parseCoordinates } from "./normalize";

export type SearchHit =
  | { type: "country"; id: string; label: string; context: string; lat: number; lng: number; iso2: string; score: number }
  | { type: "city"; id: string; label: string; context: string; lat: number; lng: number; iso2: string; score: number }
  | { type: "coords"; id: string; label: string; context: string; lat: number; lng: number; iso2: null; score: number };

interface Doc { kind: "country" | "city"; id: string; names: string[]; ref: CountryRef | CityRef; pop: number }

export interface GeoSearchIndex {
  search(query: string, opts?: { limit?: number; locale?: "es" | "en"; preferIso2?: string[] }): SearchHit[];
}

/**
 * Ranking = fuzzy text score (Fuse, 0 best) blended with entity type and popularity.
 * score = (1 - fuse) * 0.7 + popularity(log10) * 0.2 + typeBoost(country 0.1) + userContext 0.1.
 * Complexity: build O(n log n) / query ~O(n * m) over an index of a few thousand docs.
 */
export function createGeoSearch(countries: CountryRef[], cities: CityRef[]): GeoSearchIndex {
  const docs: Doc[] = [
    ...countries.map<Doc>((c) => ({
      kind: "country",
      id: c.id,
      names: [c.name.en, c.name.es, ...c.alt].map(normalize),
      ref: c,
      pop: 7,
    })),
    ...cities.map<Doc>((c) => ({ kind: "city", id: c.id, names: [normalize(c.name)], ref: c, pop: Math.log10(Math.max(c.population, 1)) })),
  ];
  const fuse = new Fuse(docs, { keys: ["names"], threshold: 0.32, ignoreLocation: true, includeScore: true, minMatchCharLength: 2 });
  const countryByIso = new Map(countries.map((c) => [c.iso2, c]));

  return {
    search(query, { limit = 8, locale = "es", preferIso2 = [] } = {}) {
      const q = query.trim();
      if (!q) return [];
      const coords = parseCoordinates(q);
      if (coords) {
        return [{ type: "coords", id: `coords:${coords.lat},${coords.lng}`, label: `${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)}`, context: "", lat: coords.lat, lng: coords.lng, iso2: null, score: 1 }];
      }
      const nq = normalize(q);
      const res = fuse.search(nq, { limit: limit * 4 });
      const hits = res.map(({ item, score }) => {
        const fz = score ?? 1;
        const exact = item.names.some((n) => n === nq) ? 0.15 : item.names.some((n) => n.startsWith(nq)) ? 0.08 : 0;
        const ctx = item.kind === "city" && preferIso2.includes((item.ref as CityRef).iso2) ? 0.1 : 0;
        const total = (1 - fz) * 0.7 + (item.pop / 8) * 0.2 + (item.kind === "country" ? 0.1 : 0) + ctx + exact;
        if (item.kind === "country") {
          const c = item.ref as CountryRef;
          const cap = c.capital;
          return { type: "country" as const, id: c.id, label: c.name[locale], context: c.continent, lat: c.centroid[1], lng: c.centroid[0], iso2: c.iso2, score: total, _cap: cap };
        }
        const c = item.ref as CityRef;
        const country = countryByIso.get(c.iso2);
        return {
          type: "city" as const, id: c.id, label: c.name,
          context: country?.name[locale] ?? c.iso2,
          lat: c.lat, lng: c.lng, iso2: c.iso2, score: total, _cap: null,
        };
      });
      hits.sort((a, b) => b.score - a.score);
      return hits.slice(0, limit).map(({ _cap, ...h }) => { void _cap; return h; });
    },
  };
}
