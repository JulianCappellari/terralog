import { describe, expect, it } from "vitest";
import { dateParts, nearestCity, parseExifDate, suggestionsFor, validateFile, type MediaMeta } from "./media";
import type { CityRef } from "../types";

const city = (name: string, lat: number, lng: number): CityRef => ({ id: `geonames:${name}`, name, iso2: "ES", admin: "", lat, lng, population: 1e6, isCapital: false });
const cities = [city("Barcelona", 41.3851, 2.1734), city("Madrid", 40.4168, -3.7038)];
const asset = (o: Partial<MediaMeta>): MediaMeta => ({ id: crypto.randomUUID(), placeId: null, tripId: null, visitId: null, name: "a.jpg", mime: "image/jpeg", width: 1, height: 1, size: 1, takenAt: null, favorite: false, exifLat: null, exifLng: null, createdAt: 0, ...o });

describe("media", () => {
  it("validates type and size; rejects SVG", () => {
    expect(validateFile({ type: "image/jpeg", size: 10 }).ok).toBe(true);
    expect(validateFile({ type: "image/svg+xml", size: 10 })).toEqual({ ok: false, reason: "type" });
    expect(validateFile({ type: "image/png", size: 26 * 1024 * 1024 })).toEqual({ ok: false, reason: "size" });
    expect(validateFile({ type: "image/png", size: 0 })).toEqual({ ok: false, reason: "empty" });
  });
  it("suggests the nearest city only within range and only for unassigned photos with GPS", () => {
    expect(nearestCity(41.4, 2.17, cities)?.city.name).toBe("Barcelona");
    expect(nearestCity(0, 0, cities)).toBeNull();
    const s = suggestionsFor([asset({ exifLat: 41.4, exifLng: 2.17 }), asset({}), asset({ exifLat: 41.4, exifLng: 2.17, placeId: crypto.randomUUID() }), asset({ exifLat: -30, exifLng: 20 })], cities);
    expect(s).toHaveLength(1);
    expect(s[0].city.name).toBe("Barcelona");
  });
  it("prefers the populous city over a closer suburb, falls back to the nearest when none is big enough", () => {
    const suburb = { ...city("Ciutat Vella", 41.38, 2.176), population: 100000 };
    expect(nearestCity(41.38, 2.176, [suburb, ...cities])?.city.name).toBe("Barcelona");
    expect(nearestCity(41.38, 2.176, [suburb])?.city.name).toBe("Ciutat Vella");
  });
  it("parses EXIF dates defensively", () => {
    expect(parseExifDate(new Date("2019-06-15T10:00:00"))).not.toBeNull();
    expect(parseExifDate(new Date("invalid"))).toBeNull();
    expect(parseExifDate("2019")).toBeNull();
    expect(parseExifDate(new Date(Date.now() + 10 * 864e5))).toBeNull();
    expect(dateParts(new Date(2019, 5, 15).getTime())).toEqual({ year: 2019, month: 6, day: 15 });
  });
});
