import { describe, expect, it } from "vitest";
import { duplicateTrip, legsOf, makeStop, makeTrip, moveStop, optimizeOrder, pathAt, pathLength, totalEstimatedKm, tripCountries } from "./trips";
import { haversineKm } from "../geo/geodesy";

const pid = () => crypto.randomUUID();
const coords: Record<string, [number, number]> = {};
const at = (lng: number, lat: number) => { const id = pid(); coords[id] = [lng, lat]; return id; };
const cof = (id: string) => coords[id] ?? null;

describe("trips", () => {
  it("builds estimated legs and totals; unknown coordinates break the chain without inventing data", () => {
    const t = makeTrip("Iberia");
    const a = at(2.17, 41.38), b = at(-3.7, 40.42), unknown = pid();
    t.stops = [makeStop(a), makeStop(b, { transport: "train" }), makeStop(unknown)];
    const legs = legsOf(t, cof);
    expect(legs).toHaveLength(1);
    expect(legs[0].source).toBe("approximate");
    expect(legs[0].mode).toBe("train");
    expect(totalEstimatedKm(legs)).toBeCloseTo(haversineKm([2.17, 41.38], [-3.7, 40.42]), 3);
  });
  it("stopovers do not derive countries", () => {
    const t = makeTrip("x");
    const a = pid(), b = pid();
    t.stops = [makeStop(a), makeStop(b, { stopover: true })];
    expect(tripCountries(t, (p) => (p === a ? "ES" : "QA"))).toEqual(["ES"]);
  });
  it("reorders stops immutably and ignores invalid moves", () => {
    const s = [makeStop(pid()), makeStop(pid()), makeStop(pid())];
    expect(moveStop(s, 0, 2).map((x) => x.id)).toEqual([s[1].id, s[2].id, s[0].id]);
    expect(moveStop(s, 0, 9)).toBe(s);
  });
  it("duplicates with new ids as a draft", () => {
    const t = makeTrip("A"); t.status = "finished"; t.stops = [makeStop(pid())];
    const d = duplicateTrip(t);
    expect(d.id).not.toBe(t.id); expect(d.stops[0].id).not.toBe(t.stops[0].id); expect(d.status).toBe("draft");
  });
  it("rejects empty names", () => expect(() => makeTrip("  ")).toThrow());
  it("pathAt covers 0, partial and full progress, including antimeridian legs", () => {
    const t = makeTrip("Pacific");
    t.stops = [makeStop(at(170, 10)), makeStop(at(-170, 20), { transport: "flight" })];
    const legs = legsOf(t, cof);
    expect(pathAt(legs, 0).drawn).toEqual([]);
    const half = pathAt(legs, 0.5);
    expect(half.head && Math.abs(half.head[0])).toBeGreaterThan(170);
    const full = pathAt(legs, 1);
    expect(full.drawn.length).toBe(2); // split at ±180
    for (const seg of full.drawn) for (const [x] of seg) expect(Math.abs(x)).toBeLessThanOrEqual(180);
    expect(pathAt([], 0.5).head).toBeNull();
  });
});

describe("optimizeOrder (NN + 2-opt heuristic)", () => {
  it("keeps the start, visits every point once and never worsens the NN tour", () => {
    const pts: [number, number][] = [[0, 0], [10, 10], [1, 1], [9, 9], [2, 2], [8, 8], [3, 3]];
    const order = optimizeOrder(pts);
    expect(order[0]).toBe(0);
    expect([...order].sort()).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(pathLength(pts, order)).toBeLessThan(pathLength(pts, [0, 1, 2, 3, 4, 5, 6]));
  });
  it("handles tiny inputs", () => {
    expect(optimizeOrder([])).toEqual([]);
    expect(optimizeOrder([[0, 0], [1, 1]])).toEqual([0, 1]);
  });
});

import { tripFromVisits } from "./trips";
describe("tripFromVisits", () => {
  const A = "11111111-1111-4111-8111-111111111111", B = "22222222-2222-4222-8222-222222222222";
  const v = (placeId: string, status: string, y: number, m: number, d: number, kind = "visit") => ({ placeId, kind, status, start: { year: y, month: m, day: d }, end: null });
  it("orders stops chronologically, ignores transit/cancelled/undated, respects the range", () => {
    const visits = [v(B, "completed", 2026, 1, 3), v(A, "completed", 2025, 12, 30), v(A, "completed", 2025, 12, 31, "transit"), { placeId: A, kind: "visit", status: "cancelled", start: { year: 2025, month: 12, day: 31 }, end: null }, { placeId: A, kind: "visit", status: "completed", start: null, end: null }];
    const t = tripFromVisits("Europa", visits, { from: "2025-12-01", to: "2026-01-31" })!;
    expect(t.stops.map((s) => s.placeId)).toEqual([A, B]);
    expect(t.status).toBe("finished");
    expect(t.start).toEqual({ year: 2025, month: 12, day: 30 });
    expect(tripFromVisits("x", visits, { from: "2027-01-01", to: null })).toBeNull();
  });
  it("is only 'planned' when some visit is still planned", () => {
    expect(tripFromVisits("p", [v(A, "completed", 2026, 1, 1), v(B, "planned", 2026, 2, 1)], { from: null, to: null })!.status).toBe("planned");
  });
  it("same-day starts are ordered by end date, whatever the input order", () => {
    const a = { ...v(A, "completed", 2025, 12, 13), end: { year: 2025, month: 12, day: 13 } };
    const b = { ...v(B, "completed", 2025, 12, 13), end: { year: 2025, month: 12, day: 16 } };
    for (const input of [[a, b], [b, a]]) expect(tripFromVisits("t", input, { from: null, to: null })!.stops.map((s) => s.placeId)).toEqual([A, B]);
  });
});
