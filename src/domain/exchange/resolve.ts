import type { CityRef, CountryRef } from "../types";
import { normalize } from "../search/normalize";
import type { NewPlaceInput } from "../rules/commands";

/**
 * Resolves a free-text place name to a canonical entity. Cities: exact normalized name (restricted to the given
 * country when present, most populous wins). Countries: exact name (es/en) or ISO2. Anything else → null
 * (never guessed, never created as a custom point).
 */
export function createResolver(countries: CountryRef[], cities: CityRef[]) {
  const byCity = new Map<string, CityRef[]>();
  for (const c of cities) { const k = normalize(c.name); (byCity.get(k) ?? byCity.set(k, []).get(k)!).push(c); }
  const byCountry = new Map<string, CountryRef>();
  for (const c of countries) for (const n of [c.name.es, c.name.en, c.iso2]) byCountry.set(normalize(n), c);
  return (name: string, iso2: string | null, locale: "es" | "en", kind: NewPlaceInput["kind"] | null = null): NewPlaceInput | null => {
    if (kind === "custom") return null;
    const key = normalize(name);
    const hits = (byCity.get(key) ?? []).filter((c) => !iso2 || c.iso2 === iso2).sort((a, b) => b.population - a.population);
    if (kind !== "country" && hits[0]) { const c = hits[0]; return { entityId: c.id, kind: "city", name: c.name, countryIso2: c.iso2, lat: c.lat, lng: c.lng }; }
    const k = byCountry.get(key);
    if (kind !== "city" && k && (!iso2 || iso2 === k.iso2)) return { entityId: k.id, kind: "country", name: k.name[locale], countryIso2: k.iso2, lat: null, lng: null };
    return null;
  };
}
