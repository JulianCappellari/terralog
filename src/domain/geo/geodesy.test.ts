import { describe, expect, it } from "vitest";
import { greatCircle, haversineKm, inBBox, isValidLngLat, pathLengthKm, splitAtAntimeridian } from "./geodesy";

describe("geodesy", () => {
  it("haversine Barcelona–Madrid ≈ 505 km", () => {
    expect(haversineKm([2.1734, 41.3851], [-3.7038, 40.4168])).toBeGreaterThan(500);
    expect(haversineKm([2.1734, 41.3851], [-3.7038, 40.4168])).toBeLessThan(510);
  });
  it("is zero for identical points and symmetric", () => {
    expect(haversineKm([10, 10], [10, 10])).toBe(0);
    expect(haversineKm([0, 0], [90, 45])).toBeCloseTo(haversineKm([90, 45], [0, 0]), 9);
  });
  it("antipodes are half the circumference", () => {
    expect(haversineKm([0, 0], [180, 0])).toBeCloseTo(20015.1, 0);
  });
  it("great circle endpoints and length match haversine", () => {
    const a: [number, number] = [-58.38, -34.6], b: [number, number] = [2.35, 48.85];
    const pts = greatCircle(a, b, 128);
    expect(pts).toHaveLength(129);
    expect(pts[0][0]).toBeCloseTo(a[0], 6);
    expect(pts[128][1]).toBeCloseTo(b[1], 6);
    expect(pathLengthKm(pts)).toBeCloseTo(haversineKm(a, b), 0);
  });
  it("great circle across the antimeridian stays continuous and splits cleanly", () => {
    const pts = greatCircle([170, 10], [-170, 20], 32);
    for (let i = 1; i < pts.length; i++) expect(Math.abs(pts[i][0] - pts[i - 1][0])).toBeLessThan(20);
    const segs = splitAtAntimeridian(pts);
    expect(segs.length).toBe(2);
    for (const s of segs) for (const [lng] of s) expect(Math.abs(lng)).toBeLessThanOrEqual(180);
    expect(pathLengthKm(segs.flat())).toBeCloseTo(haversineKm([170, 10], [-170, 20]), 0);
  });
  it("handles near-polar routes without NaN", () => {
    const pts = greatCircle([0, 89.9], [180, 89.9], 16);
    expect(pts.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y))).toBe(true);
  });
  it("validates coordinates and bboxes (incl. wrapping)", () => {
    expect(isValidLngLat(181, 0)).toBe(false);
    expect(isValidLngLat(NaN, 0)).toBe(false);
    expect(isValidLngLat(-180, -90)).toBe(true);
    expect(inBBox([179, 0], { west: 170, east: -170, south: -10, north: 10 })).toBe(true);
    expect(inBBox([0, 0], { west: 170, east: -170, south: -10, north: 10 })).toBe(false);
  });
});
