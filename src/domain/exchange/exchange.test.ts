import { describe, expect, it } from "vitest";
import { parseCSV, parseDate, planImport, toCSV, toGeoJSON, tripToGPX, tripToKML } from "./exchange";
import { makePlace, makeVisit } from "../rules/commands";
import { makeStop, makeTrip } from "../trips/trips";

const place = (name: string, lat = 41, lng = 2) => makePlace({ entityId: `geonames:${name}`, kind: "city", name, countryIso2: "ES", lat, lng });

describe("dates", () => {
  it("parses partial dates and rejects garbage", () => {
    expect(parseDate("2019")).toEqual({ year: 2019 });
    expect(parseDate("2019-03")).toEqual({ year: 2019, month: 3 });
    expect(parseDate("2019-3-7")).toEqual({ year: 2019, month: 3, day: 7 });
    expect(parseDate("")).toBeNull();
    for (const bad of ["19", "2019-13", "2019/03", "abc", "1500"]) expect(parseDate(bad)).toBeUndefined();
  });
});

describe("CSV", () => {
  it("round-trips quotes, commas and newlines", () => {
    const p = place('Ciudad, "Rara"'); const v = makeVisit({ placeId: p.id, start: { year: 2020, month: 5 }, notes: "line1\nline2, with \"quotes\"" });
    const rows = parseCSV(toCSV([p], [v]));
    expect(rows[1][0]).toBe('Ciudad, "Rara"');
    expect(rows[1][10]).toBe('line1\nline2, with "quotes"');
    const plan = planImport(toCSV([p], [v]));
    expect(plan.errors).toEqual([]);
    expect(plan.rows[0]).toMatchObject({ place: 'Ciudad, "Rara"', start: { year: 2020, month: 5 }, notes: 'line1\nline2, with "quotes"' });
  });
  it("neutralises spreadsheet formulas on export and restores on import", () => {
    const p = place("=HYPERLINK(\"x\")"); const csv = toCSV([p], [makeVisit({ placeId: p.id })]);
    expect(csv).toContain("'=HYPERLINK");
    expect(planImport(csv).rows[0].place).toBe('=HYPERLINK("x")');
  });
  it("round-trips signed coordinates, legacy escaped numbers and partial end dates", () => {
    const p = place("Oeste", -31.42, -64.19);
    const v = makeVisit({ placeId: p.id, start: { year: 2020, month: 2, day: 29 }, end: { year: 2020, month: 2 }, notes: "+ nota" });
    const csv = toCSV([p], [v]);
    expect(csv).toContain(",-31.42,-64.19,");
    for (const input of [csv, csv.replace(",-31.42,-64.19,", ",'-31.42,'-64.19,")]) {
      const plan = planImport(input);
      expect(plan.errors).toEqual([]);
      expect(plan.rows[0]).toMatchObject({ coords: { lat: -31.42, lng: -64.19 }, notes: "+ nota", placeKind: "city" });
    }
  });
  it("reports row-level errors without aborting valid rows", () => {
    const csv = "place,start,end,rating,status\nLyon,2019,2018,3,completed\nParis,2020,,9,completed\nRome,2021,,4,weird\n,2020,,,\nOslo,2022-05,,5,completed\n";
    const plan = planImport(csv);
    expect(plan.rows.map((r) => r.place)).toEqual(["Oslo"]);
    expect(plan.errors.map((e) => e.reason)).toEqual(["dateOrder", "rating", "status", "name"]);
  });
  it("requires a place column, handles BOM/CRLF, empty input", () => {
    expect(planImport("foo,bar\n1,2").errors[0].reason).toBe("columns");
    expect(planImport("\uFEFFplace\r\nLyon\r\n").rows).toHaveLength(1);
    expect(planImport("")).toEqual({ rows: [], errors: [] });
  });
});

describe("GeoJSON / GPX / KML", () => {
  it("exports valid structures and escapes XML", () => {
    const a = place("A & <B>", 41, 2), b = place("C", 48, 11), noCoords = makePlace({ entityId: "country:ES", kind: "country", name: "España", countryIso2: "ES", lat: null, lng: null });
    const t = makeTrip('Trip "x" <y>'); t.stops = [makeStop(a.id), makeStop(b.id), makeStop(noCoords.id)];
    const gj = toGeoJSON([a, b, noCoords], []);
    expect(gj.features).toHaveLength(2);
    expect(gj.features[0].geometry.coordinates).toEqual([2, 41]); // lng, lat
    const gpx = tripToGPX(t, [a, b, noCoords]);
    expect(gpx).toContain("A &amp; &lt;B&gt;");
    expect(gpx).toContain('lat="41" lon="2"');
    expect((gpx.match(/<rtept/g) ?? []).length).toBe(2);
    expect(gpx).not.toContain("<trk>");
    const kml = tripToKML(t, [a, b, noCoords]);
    expect(kml).toContain("<coordinates>2,41,0 11,48,0</coordinates>");
    expect(kml).toContain("&quot;x&quot;");
  });
});

import { createResolver } from "./resolve";
describe("resolver", () => {
  const countries = [{ id: "country:ES", iso2: "ES", name: { es: "España", en: "Spain" } }, { id: "country:FR", iso2: "FR", name: { es: "Francia", en: "France" } }] as never;
  const cities = [
    { id: "geonames:1", name: "Valencia", iso2: "ES", admin: "", lat: 39, lng: 0, population: 800000, isCapital: false },
    { id: "geonames:2", name: "Valencia", iso2: "VE", admin: "", lat: 10, lng: -68, population: 1500000, isCapital: false },
  ] as never;
  const r = createResolver(countries, cities);
  it("uses country to disambiguate and otherwise the most populous", () => {
    expect(r("valencia", "ES", "es")?.entityId).toBe("geonames:1");
    expect(r("Valencia", null, "es")?.entityId).toBe("geonames:2");
  });
  it("resolves countries by name or ISO, never guesses", () => {
    expect(r("Spain", null, "es")).toMatchObject({ entityId: "country:ES", name: "España" });
    expect(r("fr", null, "en")?.entityId).toBe("country:FR");
    expect(r("Atlantis", null, "es")).toBeNull();
    expect(r("Francia", "ES", "es")).toBeNull();
  });
});

import { expenseTotals, duplicateTrip, tripSchema } from "../trips/trips";
describe("trip expenses", () => {
  const e = (amount: number, currency: string, category = "other") => ({ id: crypto.randomUUID(), label: "x", amount, currency, category }) as never;
  it("sums per currency and category without conversion; float-safe", () => {
    const t = makeTrip("t"); t.expenses = [e(0.1, "EUR", "food"), e(0.2, "EUR", "food"), e(50, "USD", "lodging")];
    const r = expenseTotals(t);
    expect(r.byCurrency).toEqual({ EUR: 0.3, USD: 50 });
    expect(r.byCategory.EUR.food).toBe(0.3);
  });
  it("old trips without expenses still parse; duplicates get new ids", () => {
    const t = makeTrip("t"); t.expenses = [e(5, "EUR")];
    const { expenses: _x, ...legacy } = t; void _x;
    expect(tripSchema.parse(legacy).expenses).toEqual([]);
    expect(duplicateTrip(t).expenses[0].id).not.toBe(t.expenses[0].id);
  });
  it("rejects invalid expenses", () => {
    const t = makeTrip("t");
    expect(() => tripSchema.parse({ ...t, expenses: [{ id: crypto.randomUUID(), label: "x", amount: -1, currency: "EUR", category: "other" }] })).toThrow();
    expect(() => tripSchema.parse({ ...t, expenses: [{ id: crypto.randomUUID(), label: "x", amount: 1, currency: "euro", category: "other" }] })).toThrow();
  });
});

import { partialDateSchema, daysInMonth } from "../types";
describe("calendar validity", () => {
  it("rejects days that do not exist (incl. leap years)", () => {
    expect(daysInMonth(2020, 2)).toBe(29); expect(daysInMonth(2019, 2)).toBe(28); expect(daysInMonth(2019, 4)).toBe(30);
    expect(partialDateSchema.safeParse({ year: 2019, month: 2, day: 31 }).success).toBe(false);
    expect(partialDateSchema.safeParse({ year: 2019, month: 2, day: 29 }).success).toBe(false);
    expect(partialDateSchema.safeParse({ year: 2020, month: 2, day: 29 }).success).toBe(true);
    expect(partialDateSchema.safeParse({ year: 2019, month: 4, day: 31 }).success).toBe(false);
    expect(partialDateSchema.safeParse({ year: 2019, month: 12, day: 31 }).success).toBe(true);
    expect(parseDate("2019-02-30")).toBeUndefined();
    expect(parseDate("2020-02-29")).toEqual({ year: 2020, month: 2, day: 29 });
  });
});

describe("CSV rows with explicit coordinates", () => {
  it("carries valid lat/lng (decimal comma ok) and the place kind", () => {
    const plan = planImport("place,kind,country_iso2,lat,lng,status\nBayahibe,city,DO,\"18,3667\",-68.8333,completed\n");
    expect(plan.errors).toEqual([]);
    expect(plan.rows[0].coords).toEqual({ lat: 18.3667, lng: -68.8333 });
    expect(plan.rows[0].placeKind).toBe("city");
  });
  it("rejects half or out-of-range coordinates instead of guessing", () => {
    for (const row of ["X,,,10,,completed", "X,,,,20,completed", "X,,,91,10,completed", "X,,,10,181,completed", "X,,,abc,10,completed"]) {
      const p = planImport("place,kind,country_iso2,lat,lng,status\n" + row + "\n");
      expect(p.rows).toEqual([]); expect(p.errors[0].reason).toBe("coords");
    }
  });
  it("rows without coordinates keep working", () => {
    expect(planImport("place,status\nParis,completed\n").rows[0].coords).toBeNull();
  });
});
