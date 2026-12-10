import { describe, expect, it } from "vitest";
import { createGeoSearch } from "./geoSearch";
import { parseCoordinates, normalize } from "./normalize";
import { COUNTRIES, parseCities } from "../geo/reference";
import cities from "../../../public/data/cities.json";

const idx = createGeoSearch(COUNTRIES, parseCities(cities as never));

describe("geo search", () => {
  it("normalizes accents", () => expect(normalize("São Paulo")).toBe("sao paulo"));
  it("finds accent-insensitive cities with country context", () => {
    const h = idx.search("sao paulo");
    expect(h[0].label).toMatch(/S[aã]o Paulo/);
    expect(h[0].context).toBeTruthy();
  });
  it("tolerates typos", () => expect(idx.search("barcelnoa").some((h) => h.label === "Barcelona")).toBe(true));
  it("finds countries in Spanish and English", () => {
    expect(idx.search("alemania")[0].label).toBe("Alemania");
    expect(idx.search("germany", { locale: "en" })[0].label).toBe("Germany");
  });
  it("disambiguates homonyms by country", () => {
    const h = idx.search("Cordoba", { limit: 10 }).filter((x) => x.type === "city");
    expect(new Set(h.map((x) => x.iso2)).size).toBeGreaterThan(1);
  });
  it("prefers the user's countries for ties", () => {
    const h = idx.search("Cordoba", { limit: 10, preferIso2: ["AR"] });
    expect(h[0].iso2).toBe("AR");
  });
  it("parses coordinates and rejects invalid ones", () => {
    expect(parseCoordinates("41.38, 2.17")).toEqual({ lat: 41.38, lng: 2.17 });
    expect(parseCoordinates("95, 2")).toBeNull();
    expect(idx.search("-34.6 -58.4")[0].type).toBe("coords");
  });
  it("returns nothing for empty queries", () => expect(idx.search("   ")).toEqual([]));
});
