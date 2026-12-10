/**
 * Generates the bundled reference geodata (see DATA_SOURCES.md).
 * Run: pnpm geodata
 */
import { writeFileSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { feature } from "topojson-client";
import { repairGeometry, type Poly } from "../src/domain/geo/antimeridian";

const require = createRequire(import.meta.url);
type Coordinates = [number, number];
interface SourceCountry {
  cca2: string;
  cca3: string;
  ccn3?: string;
  name: { common: string; official: string };
  translations?: { spa?: { common: string; official: string } };
  altSpellings?: string[];
  region: string;
  subregion?: string;
  capital?: string[];
  capitalInfo?: { latlng?: Coordinates };
  latlng: Coordinates;
  unMember: boolean;
  independent: boolean;
  flag: string;
  area: number;
}
interface SourceCity {
  cityId: number;
  name: string;
  country: string;
  adminCode?: string;
  featureCode: string;
  population: number;
  loc: { coordinates: Coordinates };
}
const countriesRaw = require("world-countries") as SourceCountry[];
const cities = require("all-the-cities") as SourceCity[];

const TRANSCONTINENTAL: Record<string, string[]> = {
  RU: ["Europe", "Asia"], TR: ["Asia", "Europe"], KZ: ["Asia", "Europe"], EG: ["Africa", "Asia"],
  AZ: ["Asia", "Europe"], GE: ["Asia", "Europe"], AM: ["Asia", "Europe"], CY: ["Europe", "Asia"],
  PA: ["North America", "South America"], ID: ["Asia", "Oceania"],
};

function continentOf(c: SourceCountry): string {
  if (c.region === "Americas") return c.subregion === "South America" ? "South America" : "North America";
  if (c.region === "Antarctic") return "Antarctica";
  return c.region;
}

const countries = countriesRaw
  .map((c) => {
    const continent = continentOf(c);
    const cap = Array.isArray(c.capital) && c.capital.length ? c.capital[0] : null;
    const capLatLng = c.capitalInfo?.latlng;
    return {
      id: `country:${c.cca2}`,
      iso2: c.cca2,
      iso3: c.cca3,
      numeric: c.ccn3 || null,
      name: { en: c.name.common, es: c.translations?.spa?.common ?? c.name.common },
      official: c.name.official,
      alt: Array.from(new Set([...(c.altSpellings ?? []), c.name.official, c.translations?.spa?.official].filter(Boolean))),
      continent,
      continents: TRANSCONTINENTAL[c.cca2] ?? [continent],
      subregion: c.subregion || "",
      capital: cap && capLatLng ? { name: cap, lat: capLatLng[0], lng: capLatLng[1] } : cap ? { name: cap, lat: null, lng: null } : null,
      centroid: [c.latlng[1], c.latlng[0]] as [number, number],
      // the upstream dataset flags the Holy See as UN member; it is a non-member observer state
      unMember: !!c.unMember && c.cca2 !== "VA",
      independent: !!c.independent,
      flag: c.flag,
      area: c.area,
    };
  })
  .sort((a, b) => a.name.en.localeCompare(b.name.en));

writeFileSync("src/data/countries.json", JSON.stringify(countries));

// --- polygons ---
const topo = JSON.parse(readFileSync("node_modules/world-atlas/countries-50m.json", "utf8")) as Parameters<typeof feature>[0];
const collection = topo.objects.countries;
if (collection?.type !== "GeometryCollection") throw new Error("Expected a country geometry collection");
const fc = feature(topo, collection);
const byNumeric = new Map(countries.filter((c) => c.numeric).map((c) => [c.numeric!, c]));
const round = (n: number) => Math.round(n * 1e3) / 1e3;
const roundPolygon = (polygon: Poly): Poly => polygon.map((ring) => ring.map(([lng, lat]) => [round(lng), round(lat)]));
const unmatched: string[] = [];
const features = [];
for (const f of fc.features) {
  let c = f.id ? byNumeric.get(String(f.id).padStart(3, "0")) : undefined;
  if (!c && f.properties?.name === "Kosovo") c = countries.find((x) => x.iso2 === "XK");
  if (!c) { unmatched.push(typeof f.properties?.name === "string" ? f.properties.name : "Unknown"); continue; }
  if (f.geometry.type !== "Polygon" && f.geometry.type !== "MultiPolygon") continue;
  const g = repairGeometry(f.geometry);
  features.push({
    type: "Feature",
    properties: { iso2: c.iso2, name: c.name.en },
    geometry: { type: g.type, coordinates: g.type === "Polygon" ? roundPolygon(g.coordinates as Poly) : (g.coordinates as Poly[]).map(roundPolygon) },
  });
}
writeFileSync("public/data/countries.geojson", JSON.stringify({ type: "FeatureCollection", features }));
console.log("countries", countries.length, "polygons", features.length, "unmatched", unmatched);

// --- cities (pop >= 100k, capitals, or first-order admin seats >= 30k such as Venice), compact tuples ---
const iso2set = new Set(countries.map((c) => c.iso2));
const capitalNames = new Set(countries.filter((c) => c.capital).map((c) => `${c.iso2}|${c.capital!.name}`));
const out: Array<[number, string, string, string, number, number, number, 0 | 1]> = [];
for (const c of cities) {
  if (!iso2set.has(c.country)) continue;
  const isCap = c.featureCode === "PPLC" || capitalNames.has(`${c.country}|${c.name}`);
  const isSeat = c.featureCode === "PPLA" && c.population >= 30000;
  if (c.population < 100000 && !isCap && !isSeat) continue;
  out.push([c.cityId, c.name, c.country, c.adminCode ?? "", round(c.loc.coordinates[1]), round(c.loc.coordinates[0]), c.population, isCap ? 1 : 0]);
}
out.sort((a, b) => b[6] - a[6]);
writeFileSync("public/data/cities.json", JSON.stringify(out));
console.log("cities", out.length);
