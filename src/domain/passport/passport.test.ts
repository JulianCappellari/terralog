import { describe, expect, it } from "vitest";
import { passportEntries, passportSvg, stampSvg } from "./passport";
import { makePlace, makeVisit } from "../rules/commands";
import { COUNTRY_BY_ISO } from "../geo/reference";

const city = (n: string, iso: string) => makePlace({ entityId: `geonames:${n}`, kind: "city", name: n, countryIso2: iso, lat: 0, lng: 0 });

describe("passport", () => {
  it("stamps visited countries with first year and revisit flag; ignores transit/planned/cancelled", () => {
    const a = city("Lyon", "FR"), b = city("Doha", "QA"), c = city("Tokyo", "JP"), d = city("Oslo", "NO");
    const vs = [
      makeVisit({ placeId: a.id, start: { year: 2021 } }), makeVisit({ placeId: a.id, start: { year: 2018, month: 5 } }),
      makeVisit({ placeId: b.id, kind: "transit" }), makeVisit({ placeId: c.id, status: "planned" }), makeVisit({ placeId: d.id, status: "cancelled" }),
    ];
    const e = passportEntries([a, b, c, d], vs, COUNTRY_BY_ISO, () => false);
    expect(e).toHaveLength(1);
    expect(e[0]).toMatchObject({ iso2: "FR", firstYear: 2018, visits: 2, revisited: true, manualOnly: false });
  });
  it("manual country appears as manualOnly without a year", () => {
    const p = makePlace({ entityId: "country:DE", kind: "country", name: "Alemania", countryIso2: "DE", lat: null, lng: null });
    p.manualVisited = true;
    expect(passportEntries([p], [], COUNTRY_BY_ISO, () => false)[0]).toMatchObject({ iso2: "DE", firstYear: null, manualOnly: true });
  });
  it("marks capital stamps and escapes SVG text", () => {
    const e = { iso2: "ES", name: { en: "<Spain>&", es: "España" }, firstYear: 2019, visits: 1, revisited: false, capital: true, manualOnly: false };
    expect(stampSvg(e, "en")).not.toContain("<Spain>");
    expect(stampSvg(e, "es")).toContain("CAPITAL");
    const svg = passportSvg([e], 'A"B', "es");
    expect(svg).toContain("NO OFICIALES");
    expect(svg).not.toContain('A"B');
  });
  it("uses each country's custom ink, border and escaped caption in the export", () => {
    const p = city("Madrid", "ES");
    const entries = passportEntries([p], [makeVisit({ placeId: p.id })], COUNTRY_BY_ISO, () => false);
    const svg = passportSvg(entries, "TERRALOG", "es", { ES: { ink: "brick", shape: "octagon", motif: "mountain", caption: "Ruta <Norte> & sur" } });
    expect(svg).toContain("#963e31");
    expect(svg).toContain("Ruta &lt;Norte&gt; &amp; sur");
    expect(svg).toContain("M-27-56H27");
  });
});
