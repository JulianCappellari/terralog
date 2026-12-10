import { describe, expect, it } from "vitest";
import { computeStats, countingUniverse, placeStates, primaryState, progress } from "./stats";
import { makePlace, makeVisit, assertDateOrder, isFutureDate } from "./commands";
import { COUNTRIES, COUNTRY_BY_ISO } from "../geo/reference";

const city = (name: string, iso2: string, id = name) => makePlace({ entityId: `geonames:${id}`, kind: "city", name, countryIso2: iso2, lat: 0, lng: 0 });
const stats = (p: ReturnType<typeof city>[], v: ReturnType<typeof makeVisit>[]) => computeStats(p, v, COUNTRY_BY_ISO);

describe("rules engine (§10)", () => {
  it("visiting Barcelona derives Spain", () => {
    const bcn = city("Barcelona", "ES");
    const s = stats([bcn], [makeVisit({ placeId: bcn.id, start: { year: 2020 } })]);
    expect(s.countries).toEqual(["ES"]);
    expect(s.continents).toEqual(["Europe"]);
  });
  it("Barcelona + Madrid = 2 cities, 1 country", () => {
    const a = city("Barcelona", "ES"), b = city("Madrid", "ES");
    const s = stats([a, b], [makeVisit({ placeId: a.id }), makeVisit({ placeId: b.id })]);
    expect(s.cities).toHaveLength(2);
    expect(s.countries).toHaveLength(1);
  });
  it("three visits to Barcelona = 1 city, 3 visits", () => {
    const a = city("Barcelona", "ES");
    const s = stats([a], [1, 2, 3].map(() => makeVisit({ placeId: a.id })));
    expect(s.cities).toHaveLength(1);
    expect(s.totalVisits).toBe(3);
  });
  it("airport transit does not derive a country", () => {
    const a = city("Doha", "QA");
    const s = stats([a], [makeVisit({ placeId: a.id, kind: "transit" })]);
    expect(s.countries).toEqual([]);
    expect(s.totalVisits).toBe(0);
  });
  it("planned and cancelled visits do not count as history", () => {
    const a = city("Tokyo", "JP");
    const s = stats([a], [makeVisit({ placeId: a.id, status: "planned" }), makeVisit({ placeId: a.id, status: "cancelled" })]);
    expect(s.countries).toEqual([]);
    expect(s.totalVisits).toBe(0);
    expect(s.futureTrips).toBe(1);
  });
  it("manual country counts the country but no cities", () => {
    const c = makePlace({ entityId: "country:FR", kind: "country", name: "France", countryIso2: "FR", lat: null, lng: null });
    c.manualVisited = true;
    const s = stats([c], []);
    expect(s.countries).toEqual(["FR"]);
    expect(s.cities).toEqual([]);
  });
  it("removing the last visit recomputes country but respects manual marks", () => {
    const a = city("Lyon", "FR");
    const manual = makePlace({ entityId: "country:FR", kind: "country", name: "France", countryIso2: "FR", lat: null, lng: null });
    manual.manualVisited = true;
    const v = makeVisit({ placeId: a.id });
    expect(stats([a], [v]).countries).toEqual(["FR"]);
    expect(stats([a], []).countries).toEqual([]);
    expect(stats([a, manual], []).countries).toEqual(["FR"]);
  });
  it("favorites are independent of visit state and states are non-exclusive", () => {
    const a = city("Kyoto", "JP");
    a.favorite = true;
    const vs = [makeVisit({ placeId: a.id }), makeVisit({ placeId: a.id, status: "planned" })];
    const st = placeStates(a, vs);
    expect(st).toMatchObject({ visited: true, planned: true, favorite: true });
    expect(primaryState(st)).toBe("visited");
    expect(primaryState(st, ["favorite", "visited"])).toBe("favorite");
    const only = city("Oslo", "NO");
    only.favorite = true;
    expect(placeStates(only, []).visited).toBe(false);
  });
  it("current vs former residence", () => {
    const a = city("Rosario", "AR");
    expect(placeStates(a, [makeVisit({ placeId: a.id, kind: "residence", start: { year: 2000 } })]).residenceCurrent).toBe(true);
    expect(placeStates(a, [makeVisit({ placeId: a.id, kind: "residence", start: { year: 2000 }, end: { year: 2010 } })]).residenceFormer).toBe(true);
  });
  it("ignores orphan visits", () => {
    expect(stats([], [makeVisit({ placeId: crypto.randomUUID() })]).totalVisits).toBe(0);
  });
});

describe("counting universe", () => {
  it("195 = 193 UN + 2 observers; progress reports outside-universe countries", () => {
    expect(countingUniverse(COUNTRIES, "un193")).toHaveLength(193);
    expect(countingUniverse(COUNTRIES, "un195")).toHaveLength(195);
    expect(progress(["ES", "PR"], countingUniverse(COUNTRIES, "un195"))).toMatchObject({ counted: 1, outside: 1 });
  });
});

describe("dates", () => {
  it("rejects end before start, accepts partial dates", () => {
    expect(() => assertDateOrder({ year: 2021, month: 5 }, { year: 2020 })).toThrow();
    expect(() => assertDateOrder({ year: 2020 }, { year: 2020, month: 3 })).not.toThrow();
  });
  it("detects future dates", () => {
    expect(isFutureDate({ year: 2999 })).toBe(true);
    expect(isFutureDate({ year: 2000, month: 1 })).toBe(false);
    expect(isFutureDate(null)).toBe(false);
  });
  it("rejects day without month", () => {
    expect(() => makeVisit({ placeId: crypto.randomUUID(), start: { year: 2020, day: 3 } as never })).toThrow();
  });
});

import { countryDisplayStates } from "./stats";
describe("country display states", () => {
  it("derives visited from a city, planned from a future trip, ignores transit", () => {
    const a = city("Lyon", "FR"), b = city("Tokyo", "JP"), c = city("Doha", "QA");
    const vs = [makeVisit({ placeId: a.id }), makeVisit({ placeId: b.id, status: "planned" }), makeVisit({ placeId: c.id, kind: "transit" })];
    expect(countryDisplayStates([a, b, c], vs)).toEqual({ FR: "visited", JP: "planned" });
  });
  it("visited outranks planned for the same country", () => {
    const a = city("Lyon", "FR"), b = city("Paris", "FR");
    const vs = [makeVisit({ placeId: a.id }), makeVisit({ placeId: b.id, status: "planned" })];
    expect(countryDisplayStates([a, b], vs).FR).toBe("visited");
  });
});
