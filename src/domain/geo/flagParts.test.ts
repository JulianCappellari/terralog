import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { flagParts } from "./flagParts";

const geo = JSON.parse(readFileSync("public/data/countries.geojson", "utf8")) as { features: Parameters<typeof flagParts>[0] };

describe("flagParts", () => {
  it("returns only requested countries, biggest landmass first, with sane boxes", () => {
    const parts = flagParts(geo.features, new Set(["FR", "AR"]));
    expect(new Set(parts.map((p) => p.iso2))).toEqual(new Set(["FR", "AR"]));
    const fr = parts.filter((p) => p.iso2 === "FR");
    const [w, s, e, n] = fr[0].bbox;
    expect(w).toBeLessThan(0); expect(e).toBeGreaterThan(5); expect(s).toBeGreaterThan(40); expect(n).toBeLessThan(52); // metropolitan France first
    for (const p of parts) { expect(p.bbox[0]).toBeLessThan(p.bbox[2]); expect(p.rings.length).toBeGreaterThan(0); }
  });
  it("skips micro-islands and caps parts per country; empty set yields nothing", () => {
    const id = flagParts(geo.features, new Set(["ID"]));
    expect(id.length).toBeLessThanOrEqual(24);
    expect(flagParts(geo.features, new Set())).toEqual([]);
  });
});
