import { describe, expect, it } from "vitest";
import { maxLngJump, pointBounds, repairGeometry } from "./antimeridian";
import { readFileSync } from "node:fs";

const geo = JSON.parse(readFileSync("public/data/countries.geojson", "utf8"));

describe("map framing", () => {
  it("fits nearby points on opposite sides of the antimeridian", () => {
    expect(pointBounds([[178, -20], [-179, -15], [177, -17]])).toEqual([[177, -20], [181, -15]]);
  });
  it("keeps ordinary, single and empty sets usable", () => {
    expect(pointBounds([[-5, 40], [8, 45]])).toEqual([[-5, 40], [8, 45]]);
    expect(pointBounds([[-88, 10]])).toEqual([[-88, 10], [-88, 10]]);
    expect(pointBounds([])).toBeNull();
  });
});

describe("antimeridian repair", () => {
  it("splits a ring that bridges ±180 into two polygons with no world-spanning edge", () => {
    // Fiji-like sliver: stitched across the antimeridian
    const g = { type: "Polygon", coordinates: [[[177, -17], [180, -17], [-180, -17], [-178, -17], [-178, -18], [-180, -18], [180, -18], [177, -18], [177, -17]]] };
    expect(maxLngJump(g)).toBeGreaterThan(300);
    const r = repairGeometry(g);
    expect(r.type).toBe("MultiPolygon");
    expect(maxLngJump(r)).toBeLessThanOrEqual(4);
    const xs = (r.coordinates as number[][][][]).flat(2).map((p) => p[0]);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(-180);
    expect(Math.max(...xs)).toBeLessThanOrEqual(180);
  });
  it("leaves ordinary polygons and pole-encircling rings untouched", () => {
    const sq = { type: "Polygon", coordinates: [[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]] };
    expect(repairGeometry(sq)).toEqual(sq);
    const pole = { type: "Polygon", coordinates: [[[-180, -90], [-90, -70], [0, -70], [90, -70], [178, -90], [-180, -90]]] };
    expect(repairGeometry(pole).coordinates).toEqual(pole.coordinates);
  });
});

describe("bundled country polygons", () => {
  it("no country ring jumps across the map (except pole-hugging Antarctica)", () => {
    const bad = (geo as { features: Array<{ properties: { iso2: string }; geometry: { type: string; coordinates: unknown } }> }).features
      .filter((f) => f.properties.iso2 !== "AQ" && maxLngJump(f.geometry) > 180).map((f) => f.properties.iso2);
    expect(bad).toEqual([]);
  });
});
