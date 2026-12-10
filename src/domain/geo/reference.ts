import countriesJson from "@/data/countries.json";
import type { CityRef, CountryRef } from "../types";

export const COUNTRIES = countriesJson as unknown as CountryRef[];
export const COUNTRY_BY_ISO = new Map(COUNTRIES.map((c) => [c.iso2, c]));

type CityTuple = [number, string, string, string, number, number, number, 0 | 1];
export function parseCities(tuples: CityTuple[]): CityRef[] {
  return tuples.map(([id, name, iso2, admin, lat, lng, population, cap]) => ({
    id: `geonames:${id}`, name, iso2, admin, lat, lng, population, isCapital: cap === 1,
  }));
}

/** Cities are a lazily fetched reference slice (pop >= 100k + capitals), never the whole GeoNames set. */
let citiesPromise: Promise<CityRef[]> | null = null;
export function loadCities(): Promise<CityRef[]> {
  citiesPromise ??= fetch("/data/cities.json").then((r) => {
    if (!r.ok) throw new Error(`cities.json ${r.status}`);
    return r.json() as Promise<CityTuple[]>;
  }).then(parseCities).catch((e) => { citiesPromise = null; throw e; });
  return citiesPromise;
}
