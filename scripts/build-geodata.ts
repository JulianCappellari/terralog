/**
 * Generates the bundled reference geodata (see DATA_SOURCES.md).
 * Run: pnpm geodata
 */
import { writeFileSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { feature } from "topojson-client";
import { repairGeometry } from "../src/domain/geo/antimeridian";

const require = createRequire(import.meta.url);
const countriesRaw = require("world-countries") as Array<Record<string, any>>;
const cities = require("all-the-cities") as Array<Record<string, any>>;

const TRANSCONTINENTAL: Record<string, string[]> = {
  RU: ["Europe", "Asia"], TR: ["Asia", "Europe"], KZ: ["Asia", "Europe"], EG: ["Africa", "Asia"],
  AZ: ["Asia", "Europe"], GE: ["Asia", "Europe"], AM: ["Asia", "Europe"], CY: ["Europe", "Asia"],
  PA: ["North America", "South America"], ID: ["Asia", "Oceania"],
};

function continentOf(c: Record<string, any>): string {
  if (c.region === "Americas") return c.subregion === "South America" ? "South America" : "North America";
  if (c.region === "Antarctic") return "Antarctica";
  return c.region as string;
}

const countries = countriesRaw
  .map((c) => {
    const continent = continentOf(c);
    const cap = Array.isArray(c.capital) && c.capital.length ? c.capital[0] : null;
    const capLatLng = c.capitalInfo?.latlng as [number, number] | undefined;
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
const fc = feature(topo, (topo as any).objects.countries) as any;
const byNumeric = new Map(countries.filter((c) => c.numeric).map((c) => [c.numeric!, c]));
const round = (n: number) => Math.round(n * 1e3) / 1e3;
const roundCoords = (x: any): any => (typeof x[0] === "number" ? [round(x[0]), round(x[1])] : x.map(roundCoords));
let unmatched: string[] = [];
const features = [];
for (const f of fc.features) {
  let c = f.id ? byNumeric.get(String(f.id).padStart(3, "0")) : undefined;
  if (!c && f.properties?.name === "Kosovo") c = countries.find((x) => x.iso2 === "XK");
  if (!c) { unmatched.push(f.properties?.name); continue; }
  features.push({
    type: "Feature",
    properties: { iso2: c.iso2, name: c.name.en },
    geometry: (() => { const g = repairGeometry(f.geometry); return { type: g.type, coordinates: roundCoords(g.coordinates) }; })(),
  });
}
writeFileSync("public/data/countries.geojson", JSON.stringify({ type: "FeatureCollection", features }));
console.log("countries", countries.length, "polygons", features.length, "unmatched", unmatched);

// --- cities (pop >= 100k, capitals, or first-order admin seats >= 30k such as Venice), , compact tuples ---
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
