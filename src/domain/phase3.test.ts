import { describe, expect, it } from "vitest";
import { ACHIEVEMENTS, computeMetrics, evaluate, travelDays } from "./achievements/achievements";
import { averageDuration, cumulativeCountries, monthActivity, periodSummary, rankings, seasonDistribution, transportDistribution } from "./analytics/analytics";
import { recommend, type Preferences } from "./recommendations/recommend";
import { makePlace, makeVisit } from "./rules/commands";
import { wishSchema } from "./wishlist/wishlist";
import { makeTrip, makeStop } from "./trips/trips";
import { COUNTRY_BY_ISO } from "./geo/reference";
import type { UserPlace } from "./types";

const city = (name: string, iso: string, lat = 10, lng = 10): UserPlace => makePlace({ entityId: `geonames:${name}`, kind: "city", name, countryIso2: iso, lat, lng });
const none = () => null;

describe("achievements", () => {
  it("evaluates declaratively and recomputes after deletion", () => {
    const a = city("Lyon", "FR"), b = city("Tokyo", "JP");
    const v1 = makeVisit({ placeId: a.id }), v2 = makeVisit({ placeId: b.id });
    const unlocked = (vs: typeof v1[]) => evaluate(computeMetrics([a, b], vs, [], COUNTRY_BY_ISO, () => false, none)).filter((r) => r.unlocked).map((r) => r.def.id);
    expect(unlocked([v1, v2])).toEqual(expect.arrayContaining(["countries-1", "continents-2"]));
    expect(unlocked([v1])).not.toContain("continents-2");
    expect(unlocked([])).toEqual([]);
  });
  it("is data-driven: every definition has a positive threshold and unique id", () => {
    expect(new Set(ACHIEVEMENTS.map((d) => d.id)).size).toBe(ACHIEVEMENTS.length);
    expect(ACHIEVEMENTS.every((d) => d.threshold > 0)).toBe(true);
  });
  it("counts travel days only from complete dates; excludes planned/cancelled/partial", () => {
    const p = city("X", "FR");
    const vs = [
      makeVisit({ placeId: p.id, start: { year: 2020, month: 1, day: 1 }, end: { year: 2020, month: 1, day: 10 } }), // 10
      makeVisit({ placeId: p.id, start: { year: 2020, month: 2 }, end: { year: 2020, month: 2, day: 9 } }), // partial
      makeVisit({ placeId: p.id, status: "cancelled", start: { year: 2020, month: 3, day: 1 }, end: { year: 2020, month: 3, day: 9 } }),
    ];
    expect(travelDays(vs)).toBe(10);
  });
  it("counts only finished trips' estimated km", () => {
    const a = city("A", "FR", 0, 0), b = city("B", "FR", 0, 90);
    const t = makeTrip("t"); t.stops = [makeStop(a.id), makeStop(b.id)];
    const coords = (id: string) => (id === a.id ? [0, 0] as [number, number] : [90, 0] as [number, number]);
    expect(computeMetrics([a, b], [], [t], COUNTRY_BY_ISO, () => false, coords).estimatedKm).toBe(0);
    t.status = "finished";
    expect(computeMetrics([a, b], [], [t], COUNTRY_BY_ISO, () => false, coords).estimatedKm).toBeGreaterThan(9000);
  });
});

describe("analytics", () => {
  it("seasons respect hemisphere and skip unknowns", () => {
    const n = city("Oslo", "NO", 60), s = city("Lima", "PE", -12);
    const vs = [makeVisit({ placeId: n.id, start: { year: 2020, month: 7 } }), makeVisit({ placeId: s.id, start: { year: 2020, month: 7 } }), makeVisit({ placeId: n.id, start: { year: 2020 } })];
    const r = seasonDistribution([n, s], vs, COUNTRY_BY_ISO);
    expect(r).toMatchObject({ summer: 1, winter: 1, skipped: 1 });
  });
  it("cumulative countries by first year; revisits do not double count", () => {
    const a = city("Lyon", "FR"), b = city("Paris", "FR"), c = city("Rome", "IT");
    const vs = [makeVisit({ placeId: a.id, start: { year: 2018 } }), makeVisit({ placeId: b.id, start: { year: 2019 } }), makeVisit({ placeId: c.id, start: { year: 2019 } })];
    expect(cumulativeCountries([a, b, c], vs)).toEqual([{ year: 2018, total: 1 }, { year: 2019, total: 2 }]);
  });
  it("rankings, month activity, period summary, average duration, transport", () => {
    const a = city("Lyon", "FR"), b = city("Rome", "IT");
    const vs = [makeVisit({ placeId: a.id, start: { year: 2018, month: 3, day: 1 }, end: { year: 2018, month: 3, day: 5 } }), makeVisit({ placeId: a.id, start: { year: 2019, month: 3 } }), makeVisit({ placeId: b.id, start: { year: 2019, month: 5 } })];
    expect(rankings([a, b], vs).cities[0]).toEqual(["Lyon", 2]);
    expect(monthActivity(vs)[2]).toBe(2);
    expect(periodSummary([a, b], vs, 2019)).toEqual({ year: 2019, visits: 2, countries: 2, cities: 2 });
    expect(averageDuration(vs)).toEqual({ days: 5, sample: 1 });
    expect(averageDuration([])).toBeNull();
    expect(transportDistribution([{ status: "finished", stops: [{ transport: "unknown" }, { transport: "train" }] }, { status: "planned", stops: [{ transport: "x" }, { transport: "flight" }] }])).toEqual({ train: 1 });
  });
});

describe("recommendations", () => {
  const wish = (name: string, iso: string, w: object, lat = 0, lng = 0) => { const p = city(name, iso, lat, lng); p.wishlist = true; p.wish = wishSchema.parse(w); return p; };
  const base: Preferences = { availableDays: null, maxBudget: null, currency: null, month: null, interests: [], origin: null };
  const co = (p: UserPlace) => [p.lng!, p.lat!] as [number, number];

  it("ranks by priority when no other data exists and flags missing data instead of inventing it", () => {
    const r = recommend([wish("Low", "JP", { priority: 1 }), wish("High", "IT", { priority: 3 })], base, co, new Set());
    expect(r[0].place.name).toBe("High");
    expect(r[0].factors.find((f) => f.factor === "budget")?.score).toBeNull();
  });
  it("budget, duration, season and interests change the ranking with explanations", () => {
    const a = wish("Cheap", "PT", { priority: 2, budget: 500, currency: "EUR", durationDays: 5, season: [6], interests: ["playa"] });
    const b = wish("Pricey", "JP", { priority: 2, budget: 5000, currency: "EUR", durationDays: 20, season: [1], interests: ["museos"] });
    const r = recommend([b, a], { availableDays: 7, maxBudget: 1000, currency: "EUR", month: 6, interests: ["Playa"], origin: null }, co, new Set());
    expect(r[0].place.name).toBe("Cheap");
    expect(r[0].factors.filter((f) => f.score !== null && f.score >= 1).map((f) => f.factor)).toEqual(expect.arrayContaining(["budget", "duration", "season"]));
    expect(r[1].factors.find((f) => f.factor === "budget")?.note).toBe("over");
  });
  it("does not compare budgets across currencies", () => {
    const r = recommend([wish("X", "PT", { budget: 100, currency: "USD" })], { ...base, maxBudget: 1000, currency: "EUR" }, co, new Set());
    expect(r[0].factors.find((f) => f.factor === "budget")?.score).toBeNull();
  });
  it("prefers nearer places and unvisited countries; ties are deterministic", () => {
    const near = wish("Near", "FR", {}, 1, 1), far = wish("Far", "FR", {}, 50, 50), known = wish("Known", "ES", {}, 1, 1);
    const r = recommend([far, known, near], { ...base, origin: [0, 0] }, co, new Set(["ES"]));
    expect(r.findIndex((x) => x.place.name === "Known")).toBeGreaterThan(r.findIndex((x) => x.place.name === "Near"));
    expect(r[0].place.name).toBe("Near");
    expect(recommend([wish("B", "FR", {}), wish("A", "FR", {})], base, co, new Set()).map((x) => x.place.name)).toEqual(["A", "B"]);
  });
  it("ignores non-wishlist places and returns [] for empty input", () => {
    const p = city("Z", "FR"); expect(recommend([p], base, co, new Set())).toEqual([]);
  });
});
